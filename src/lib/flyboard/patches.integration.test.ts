import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chapterDate } from "./claimFlights";

const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sessionPath = `${process.env.HOME}/.cache/lovable-auth/session.json`;
const base = "http://127.0.0.1:8001/rest/v1/";
let token = "";
let member = 0;
let chapterBefore: string[] = [];
let weekendsBefore: string[] = [];
const aircraft = "fb500000-0000-4000-8000-0000000000a1";
const flightId = (n: number) => `fb500000-0000-4000-8000-00000000000${n}`;

function accessToken(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.access_token === "string") return record.access_token;
  for (const child of Object.values(record)) { const result = accessToken(child); if (result) return result; }
  return undefined;
}
async function request(path: string, body?: unknown, auth = token, method = body === undefined ? "GET" : "POST") {
  const response = await fetch(base + path, { method, headers: { apikey: service!, Authorization: `Bearer ${auth}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
const admin = (path: string, body?: unknown, method?: string) => request(path, body, service, method);
const rows = async (path: string) => (await admin(path)).data;
const dateAgo = (days: number) => new Date(Date.parse(`${chapterDate()}T12:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
const awards = async () => Object.fromEntries((await rows(`flyboard_patch_awards?member_key_id=eq.${member}`)).map((row: { patch_id: string }) => [row.patch_id, row]));

async function flight(n: number, values: { days: number; from: string; to: string; member: number | null; provider: "flyitaly" | "example" }) {
  const date = dateAgo(values.days);
  const created = await admin("flyboard_flights", { id: flightId(n), aircraft_id: aircraft, departure_time: `${date}T20:00:00Z`, arrival_time: `${date}T21:00:00Z`, flight_date: date, departure_field: values.from, arrival_field: values.to, duration_seconds: 3600, distance_nm: 60, member_key_id: values.member });
  expect(created.status).toBe(201);
  expect((await admin("flyboard_provider_observations", { flight_id: flightId(n), provider: values.provider, provider_flight_key: `patch-test-${n}` })).status).toBe(201);
  return date;
}
async function cleanup() {
  await admin(`flyboard_flights?aircraft_id=eq.${aircraft}`, undefined, "DELETE");
  await admin(`flyboard_aircraft?id=eq.${aircraft}`, undefined, "DELETE");
  if (!member) return;
  await admin(`flyboard_patch_awards?member_key_id=eq.${member}`, undefined, "DELETE");
  await admin(`flyboard_patch_marks?member_key_id=eq.${member}`, undefined, "DELETE");
  await admin(`flyboard_member_settings?key_id=eq.${member}`, { welcomed_at: null, show_name: true }, "PATCH");
}

describe.skipIf(!service || !existsSync(sessionPath))("Flyboard patches in the isolated draft", () => {
  beforeAll(async () => {
    token = accessToken(JSON.parse(readFileSync(sessionPath, "utf8"))) ?? "";
    const identity = token.split(".")[1];
    if (!identity || !JSON.parse(Buffer.from(identity, "base64url").toString()).email?.startsWith("agent-test+")) throw new Error("Mint a separate test-user session before these checks");
    member = (await request("rpc/flyboard_current_key_id", {})).data;
    expect(member).toBeGreaterThan(0);
    await cleanup();
    chapterBefore = (await rows("flyboard_patch_awards?member_key_id=is.null&select=id")).map((row: { id: string }) => row.id);
    weekendsBefore = (await rows("flyboard_patch_marks?member_key_id=is.null&select=mark")).map((row: { mark: string }) => row.mark);
    expect((await admin("flyboard_aircraft", { id: aircraft, registration: "N913PT" })).status).toBe(201);
  });
  afterAll(async () => {
    await cleanup();
    for (const row of await rows("flyboard_patch_awards?member_key_id=is.null&select=id")) if (!chapterBefore.includes(row.id)) await admin(`flyboard_patch_awards?id=eq.${row.id}`, undefined, "DELETE");
    for (const row of await rows("flyboard_patch_marks?member_key_id=is.null&select=mark")) if (!weekendsBefore.includes(row.mark)) await admin(`flyboard_patch_marks?member_key_id=is.null&mark=eq.${row.mark}`, undefined, "DELETE");
  });

  it("example flights never earn patches", async () => {
    await flight(1, { days: 4, from: "S43", to: "FHR", member, provider: "example" });
    expect(await awards()).toEqual({});
  });
  it("a recorded flight earns its patches straight away and records the earning flight", async () => {
    const date = await flight(2, { days: 3, from: "S43", to: "FHR", member, provider: "flyitaly" });
    const earned = await awards();
    expect(Object.keys(earned)).toEqual(expect.arrayContaining(["on-the-chart", "first-ink", "island-hopper"]));
    expect(earned["island-hopper"]).toMatchObject({ flight_id: flightId(2), earned_on: date, detail: "reached Friday Harbor", tier: 1 });
    expect(earned["coast-run"]).toBeUndefined();
    expect(earned["cascade-crossing"]).toBeUndefined();
  });
  it("crossing the Cascade crest counts in either direction", async () => {
    await flight(3, { days: 2, from: "ELN", to: "S43", member, provider: "flyitaly" });
    expect((await awards())["cascade-crossing"]).toMatchObject({ flight_id: flightId(3) });
  });
  it("an unclaimed shared flight earns no pilot patch until it is claimed", async () => {
    await flight(4, { days: 1, from: "S43", to: "HQM", member: null, provider: "flyitaly" });
    expect((await awards())["coast-run"]).toBeUndefined();
    expect((await admin(`flyboard_flights?id=eq.${flightId(4)}`, { member_key_id: member }, "PATCH")).status).toBe(204);
    expect((await awards())["coast-run"]).toMatchObject({ flight_id: flightId(4), detail: "reached Bowerman Field" });
  });
  it("shows earned patches stitched and the rest as outlines on the member's jacket", async () => {
    const result = await request("rpc/flyboard_jackets", {});
    expect(result.status).toBe(200);
    const mine = Object.fromEntries(result.data.mine.map((patch: { id: string }) => [patch.id, patch]));
    expect(mine["island-hopper"]).toMatchObject({ tier: 1, is_new: true });
    expect(mine["long-legs"]).toMatchObject({ tier: 0, earned_on: null });
    expect(result.data.mine).toHaveLength(19);
    expect(result.data.chapter.map((patch: { name: string }) => patch.name)).toEqual(expect.arrayContaining(["Many Wings", "Oshkosh", "Compass Rose", "Passport", "Full House", "Every Weekend", "Fly-Out", "New Ink"]));
    const manyWings = result.data.chapter.find((patch: { id: string }) => patch.id === "many-wings");
    expect(manyWings.participation.milestones.map((milestone: { threshold: number }) => milestone.threshold)).toEqual([5, 10, 25, 50, 75, 100]);
    expect(manyWings.participation.count).toBeGreaterThanOrEqual(0);
    expect(manyWings.earner).toBeNull();
  });
  it("offers the welcome once, with On the Chart always among the patches", async () => {
    const first = await request("rpc/flyboard_welcome", {});
    expect(first.data.pending).toBe(true);
    expect(first.data.flights).toBe(3);
    expect(Number(first.data.miles)).toBe(180);
    expect(first.data.patches.map((patch: { id: string }) => patch.id)).toContain("on-the-chart");
    expect((await request("rpc/flyboard_welcome_done", {})).status).toBe(204);
    expect((await request("rpc/flyboard_welcome", {})).data.pending).toBe(false);
  });
  it("never takes a patch away when its flight is no longer kept", async () => {
    expect((await admin(`flyboard_flights?aircraft_id=eq.${aircraft}`, undefined, "DELETE")).status).toBe(204);
    const earned = await awards();
    expect(earned["island-hopper"]).toMatchObject({ flight_id: null, detail: "reached Friday Harbor" });
    expect(earned["coast-run"]).toBeDefined();
  });
  it("stitches Regular plain at 4 weeks in a row, silver at 8 and gold at 12", async () => {
    const weeks = async (from: number, to: number) => {
      for (let week = from; week <= to; week++) await admin("flyboard_patch_marks", { member_key_id: member, kind: "week", mark: String(week) });
      expect((await admin("rpc/flyboard_evaluate_member", { _m: member })).status).toBe(204);
      return (await awards()).regular?.tier;
    };
    await admin(`flyboard_patch_marks?member_key_id=eq.${member}&kind=eq.week`, undefined, "DELETE");
    expect(await weeks(5000, 5002)).toBeUndefined();
    expect(await weeks(5003, 5003)).toBe(1);
    expect(await weeks(5005, 5007)).toBe(1);
    expect(await weeks(5004, 5004)).toBe(2);
    expect(await weeks(5008, 5011)).toBe(3);
  });
  it("keeps a hidden member's jacket private from others but visible to themselves", async () => {
    const [hidden] = await rows("flyboard_member_settings?show_name=eq.false&select=key_id&limit=1");
    expect(hidden.key_id).not.toBe(member);
    expect((await request("rpc/flyboard_member_jacket", { _key_id: hidden.key_id })).status).toBe(400);
    await admin(`flyboard_member_settings?key_id=eq.${member}`, { show_name: false }, "PATCH");
    const own = await request("rpc/flyboard_member_jacket", { _key_id: member });
    expect(own.status).toBe(200);
    expect(own.data.patches.every((patch: { tier: number }) => patch.tier > 0)).toBe(true);
  });
  it("keeps patch records and scoring out of direct member reach", async () => {
    for (const path of ["flyboard_patch_awards?select=id", "flyboard_patches?select=id", "flyboard_patch_marks?select=mark"]) expect((await request(path)).status).not.toBe(200);
    expect((await request("rpc/flyboard_evaluate_all", {})).status).not.toBe(204);
    expect((await request("rpc/flyboard_award", { _patch: "long-legs", _member: member, _tier: 1, _flight: null })).status).not.toBe(204);
  });
});
