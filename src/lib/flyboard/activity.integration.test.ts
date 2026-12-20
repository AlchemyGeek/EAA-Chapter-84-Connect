import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { chapterDate } from "./claimFlights";

const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sessionPath = `${process.env.HOME}/.cache/lovable-auth/session.json`;
let token = "";
let memberKey = 0;
let memberName = "";
const base = "http://127.0.0.1:8001/rest/v1/";
function accessToken(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.access_token === "string") return record.access_token;
  for (const child of Object.values(record)) { const result = accessToken(child); if (result) return result; }
  return undefined;
}
async function request(path: string, body?: unknown, auth = token, method = body === undefined ? "GET" : "POST") {
  if (!service) throw new Error("Local draft credential unavailable");
  const response = await fetch(base + path, { method, headers: { apikey: service, Authorization: `Bearer ${auth}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function rows(path: string) {
  const result = await request(path, undefined, service);
  if (result.status !== 200) throw new Error("Local draft read failed");
  return result.data;
}
async function patch(path: string, values: unknown) {
  const result = await request(path, values, service, "PATCH");
  if (result.status !== 204) throw new Error("Local fixture update failed");
}
async function activity(days = 30, examples = true) {
  const result = await request("rpc/flyboard_activity", { _days: days, _include_examples: examples });
  expect(result.status).toBe(200);
  return result.data;
}
const dateAgo = (days: number) => new Date(Date.parse(`${chapterDate()}T12:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
const fixture = "fb200000-0000-4000-8000-000000000001";

describe.skipIf(!service || !existsSync(sessionPath))("Flyboard private activity in the isolated draft", () => {
  beforeAll(async () => {
    token = accessToken(JSON.parse(readFileSync(sessionPath, "utf8"))) ?? "";
    const identity = token.split(".")[1];
    if (!identity || !JSON.parse(Buffer.from(identity, "base64url").toString()).email?.startsWith("agent-test+")) throw new Error("Mint a separate test-user session before these checks");
    memberKey = (await request("rpc/flyboard_current_key_id", {})).data;
    const [member] = await rows(`roster_members?key_id=eq.${memberKey}&select=first_name,last_name`);
    memberName = `${member.first_name} ${member.last_name}`;
    expect((await request("rpc/flyboard_visit_summary", {})).status).toBe(200);
  });
  it("includes existing recorded flights before member launch, excluding examples", async () => {
    const result = await request("rpc/flyboard_journey", {});
    expect(result.status).toBe(200);
    expect(result.data.launch_date).toBeNull();
    const flights = await rows("flyboard_flights?counted=is.true&select=id,distance_nm");
    const examples = new Set((await rows("flyboard_provider_observations?provider=eq.example&select=flight_id")).map((row: { flight_id: string }) => row.flight_id));
    const expected = flights.filter((flight: { id: string }) => !examples.has(flight.id)).reduce((sum: number, flight: { distance_nm: number }) => sum + Number(flight.distance_nm), 0);
    expect(expected).toBeGreaterThan(0);
    expect(Number(result.data.distance_nm)).toBeCloseTo(expected, 2);
    expect(result.data.stops.map((stop: { name: string }) => stop.name)).toEqual(["Harvey Field", "Oshkosh", "Goose Bay", "Narsarsuaq", "Reykjavik", "Wick", "Friedrichshafen", "Athens", "Dubai", "Mumbai", "Bangkok", "Tokyo", "Anchorage", "Harvey Field"]);
  });
  it("uses permanent journey miles rather than a recent flight sum", async () => {
    const [config] = await rows("flyboard_config?singleton=eq.true");
    const [totals] = await rows("flyboard_chapter_totals?singleton=eq.true");
    try {
      await patch("flyboard_config?singleton=eq.true", { member_launch_date: chapterDate() });
      await patch("flyboard_chapter_totals?singleton=eq.true", { journey_distance_nm: 9999 });
      expect(Number((await request("rpc/flyboard_journey", {})).data.distance_nm)).toBe(9999);
      await patch("flyboard_config?singleton=eq.true", { member_launch_date: dateAgo(-1) });
      expect(Number((await request("rpc/flyboard_journey", {})).data.distance_nm)).toBe(9999);
    } finally {
      await patch("flyboard_config?singleton=eq.true", { member_launch_date: config.member_launch_date });
      await patch("flyboard_chapter_totals?singleton=eq.true", { journey_distance_nm: totals.journey_distance_nm });
    }
  });
  it.each([30, 60, 90])("includes exactly %i calendar days, not an extra day", async (days) => {
    const [flight] = await rows(`flyboard_flights?id=eq.${fixture}`);
    try {
      await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: dateAgo(days - 1) });
      const included = await activity(days);
      await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: dateAgo(days) });
      const excluded = await activity(days);
      expect(included.flights).toBe(excluded.flights + 1);
    } finally { await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: flight.flight_date }); }
  });
  it("excludes example flights by default", async () => {
    const [flight] = await rows(`flyboard_flights?id=eq.${fixture}`);
    const before = await activity(30, false);
    try {
      await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: dateAgo(1), duration_seconds: 7200 });
      const after = await activity(30, false);
      expect(after.flights).toBe(before.flights);
      expect(after.hours).toBe(before.hours);
    } finally { await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: flight.flight_date, duration_seconds: flight.duration_seconds }); }
  });
  it("counts hidden members anonymously without exposing their names or tails", async () => {
    const data = await activity();
    const flights = await rows(`flyboard_flights?counted=is.true&flight_date=gte.${dateAgo(29)}&flight_date=lte.${chapterDate()}&select=member_key_id,arrival_field,duration_seconds`);
    expect(data.members).toBe(new Set(flights.map((flight: { member_key_id: number | null }) => flight.member_key_id).filter((id: number | null) => id !== null)).size);
    expect(data.fields).toBe(new Set(flights.map((flight: { arrival_field: string | null }) => flight.arrival_field).filter(Boolean)).size);
    expect(Number(data.hours)).toBe(Math.round(flights.reduce((sum: number, flight: { duration_seconds: number }) => sum + flight.duration_seconds, 0) / 3600 * 10) / 10);
    expect(JSON.stringify(data.moments)).not.toContain("Anton Sorensen");
    expect(JSON.stringify(data)).not.toContain("N84AS");
    expect(data.moments.length).toBeLessThanOrEqual(3);
  });
  it("requires a demonstrated 60-day gap for Back in the air", async () => {
    const id = "fb200000-0000-4000-8000-000000000002";
    const [earlier] = await rows(`flyboard_flights?id=eq.${fixture}`);
    const [later] = await rows(`flyboard_flights?id=eq.${id}`);
    try {
      await patch(`flyboard_flights?id=eq.${fixture}`, { member_key_id: memberKey, flight_date: dateAgo(62), departure_time: `${dateAgo(62)}T18:00:00Z`, arrival_time: `${dateAgo(62)}T19:00:00Z` });
      await patch(`flyboard_flights?id=eq.${id}`, { member_key_id: memberKey, flight_date: dateAgo(2), departure_time: `${dateAgo(2)}T18:00:00Z`, arrival_time: `${dateAgo(2)}T19:00:00Z` });
      const data = await activity();
      expect(data.moments.find((moment: { kind: string }) => moment.kind === "back_in_air")?.names).toEqual([memberName]);
      await patch(`flyboard_flights?id=eq.${fixture}`, { flight_date: dateAgo(61), departure_time: `${dateAgo(61)}T18:00:00Z`, arrival_time: `${dateAgo(61)}T19:00:00Z` });
      expect((await activity()).moments.some((moment: { kind: string }) => moment.kind === "back_in_air")).toBe(false);
    } finally {
      await patch(`flyboard_flights?id=eq.${fixture}`, earlier);
      await patch(`flyboard_flights?id=eq.${id}`, later);
    }
  });
  it("uses Pacific arrival dates for crossed paths and omits hidden members", async () => {
    const id = "fb200000-0000-4000-8000-000000000002";
    const [first] = await rows(`flyboard_flights?id=eq.${fixture}`);
    const [second] = await rows(`flyboard_flights?id=eq.${id}`);
    const [settings] = await rows(`flyboard_member_settings?key_id=eq.${memberKey}`);
    try {
      await patch(`flyboard_flights?id=eq.${fixture}`, { member_key_id: memberKey, flight_date: dateAgo(2), departure_time: `${dateAgo(2)}T23:00:00Z`, arrival_time: `${dateAgo(1)}T01:00:00Z`, arrival_field: "HQM" });
      await patch(`flyboard_flights?id=eq.${id}`, { member_key_id: 1001, flight_date: dateAgo(2), departure_time: `${dateAgo(1)}T02:00:00Z`, arrival_time: `${dateAgo(1)}T03:00:00Z`, arrival_field: "HQM" });
      const crossed = (await activity()).moments.find((moment: { kind: string }) => moment.kind === "crossed_paths");
      expect(crossed?.names).toEqual([memberName, "Karen Holloway"].sort());
      expect(crossed?.date).toBe(dateAgo(2));
      await patch(`flyboard_flights?id=eq.${id}`, { arrival_time: `${dateAgo(1)}T09:00:00Z` });
      expect((await activity()).moments.some((moment: { kind: string; date: string; names: string[] }) => moment.kind === "crossed_paths" && moment.date === dateAgo(2) && moment.names.includes(memberName))).toBe(false);
      await patch(`flyboard_flights?id=eq.${id}`, { arrival_time: `${dateAgo(1)}T03:00:00Z` });
      const before = await activity();
      await patch(`flyboard_member_settings?key_id=eq.${memberKey}`, { show_name: false });
      const hidden = await activity();
      expect(hidden.members).toBe(before.members);
      expect(JSON.stringify(hidden.moments)).not.toContain(memberName);
    } finally {
      await patch(`flyboard_flights?id=eq.${fixture}`, first);
      await patch(`flyboard_flights?id=eq.${id}`, second);
      await patch(`flyboard_member_settings?key_id=eq.${memberKey}`, { show_name: settings.show_name });
    }
  });
  it("does not repeat the same new-flight greeting on a second visit", async () => {
    await patch(`flyboard_member_settings?key_id=eq.${memberKey}`, { last_visited_at: "2026-01-01T00:00:00Z" });
    const expected = await activity(90, false);
    const first = await request("rpc/flyboard_visit_summary", {});
    expect(first.data.new_flights).toBe(expected.flights);
    const second = await request("rpc/flyboard_visit_summary", {});
    expect(second.data.new_flights).toBe(0);
    expect(second.data.latest).toBeNull();
  });
  it("rejects unsupported periods", async () => {
    expect((await request("rpc/flyboard_activity", { _days: 31 })).status).toBe(400);
  });
});