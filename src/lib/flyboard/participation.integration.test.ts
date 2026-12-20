// Run sequentially against the isolated draft with a separately minted officer test session.
import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = "http://127.0.0.1:8001/rest/v1/";
const sessionPath = `${process.env.HOME}/.cache/lovable-auth/session.json`;
const memberIds = Array.from({ length: 100 }, (_, index) => 900001 + index);
const aircraftId = "fb900000-0000-4000-8000-000000000001";
let token = "";
let originalTotals: Array<{ id: string; flights_count: number; duration_seconds: number; distance_nm: number; updated_at: string }> = [];
let originalMilestones: Array<Record<string, unknown>> = [];
let originalAward: Record<string, unknown> | null = null;

function accessToken(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.access_token === "string") return record.access_token;
  for (const child of Object.values(record)) { const result = accessToken(child); if (result) return result; }
  return undefined;
}
async function call(path: string, body?: unknown, method = body === undefined ? "GET" : "POST", auth = key) {
  const response = await fetch(base + path, { method, headers: { apikey: key!, Authorization: `Bearer ${auth}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function rows(path: string) {
  const result = await call(path);
  if (result.status !== 200) throw new Error(`Draft read failed (${result.status}): ${path}`);
  return result.data;
}
async function mutate(path: string, body: unknown, method = "POST", auth = key) {
  const result = await call(path, body, method, auth);
  if (result.status >= 300) throw new Error(`Draft write failed (${result.status}): ${path}`);
  return result.data;
}
const milestones = () => rows("flyboard_patch_milestones?patch_id=eq.many-wings&select=threshold,earned_on,flight_id&order=threshold");
const award = async () => (await rows("flyboard_patch_awards?patch_id=eq.many-wings&member_key_id=is.null&select=*"))[0] ?? null;
const participantCount = async () => (await rows("flyboard_member_totals?member_key_id=not.is.null&flights_count=gt.0&select=member_key_id")).length;
const sync = (correct = false) => mutate("rpc/flyboard_sync_participation", { _flight: null, _correct: correct });

async function setParticipants(count: number) {
  await mutate(`flyboard_member_totals?member_key_id=in.(${memberIds.join(",")})`, undefined, "DELETE");
  if (count) await mutate("flyboard_member_totals", memberIds.slice(0, count).map((member_key_id) => ({ member_key_id, flights_count: 1, duration_seconds: 3600, distance_nm: 50 })));
  await sync();
}
async function removeFixtures() {
  await mutate(`flyboard_flights?aircraft_id=eq.${aircraftId}`, undefined, "DELETE");
  await mutate(`flyboard_member_aircraft?aircraft_id=eq.${aircraftId}`, undefined, "DELETE");
  await mutate(`flyboard_aircraft?id=eq.${aircraftId}`, undefined, "DELETE");
  await mutate(`flyboard_member_totals?member_key_id=in.(${memberIds.join(",")})`, undefined, "DELETE");
  await mutate(`roster_members?key_id=in.(${memberIds.join(",")})`, undefined, "DELETE");
}
async function rentalFlight(member: number, suffix: string) {
  const id = `fb900000-0000-4000-8000-0000000000${suffix}`;
  const hour = Number(suffix);
  await mutate("flyboard_member_aircraft", { key_id: member, aircraft_id: aircraftId, relationship: "rental" });
  await mutate("flyboard_flights", { id, aircraft_id: aircraftId, departure_time: `2026-12-07T${hour}:00:00Z`, arrival_time: `2026-12-07T${hour + 1}:00:00Z`, flight_date: "2026-12-07", departure_field: "S43", arrival_field: "PAE", duration_seconds: 3600, distance_nm: 35, counted: false, processed_at: new Date().toISOString() });
  await mutate("flyboard_provider_observations", { flight_id: id, provider: "flyitaly", provider_flight_key: `many-wings-${suffix}` });
  await mutate(`flyboard_flights?id=eq.${id}`, { member_key_id: member, is_rental: true }, "PATCH");
  await mutate("rpc/flyboard_count_flight", { _flight_id: id });
  await mutate("rpc/flyboard_attribute_flight", { _flight_id: id, _member_key_id: member });
  await mutate("rpc/flyboard_evaluate_chapter", { _flight: id });
  return id;
}

describe.skipIf(!key || !existsSync(sessionPath))("Many Wings participation in the isolated draft", () => {
  beforeAll(async () => {
    token = accessToken(JSON.parse(readFileSync(sessionPath, "utf8"))) ?? "";
    const identity = token.split(".")[1];
    if (!identity || !JSON.parse(Buffer.from(identity, "base64url").toString()).email?.startsWith("agent-test+")) throw new Error("Mint a separate test-user session before these checks");
    expect((await call("rpc/flyboard_current_key_id", {}, "POST", token)).data).toBeGreaterThan(0);
    await removeFixtures();
    originalTotals = await rows("flyboard_member_totals?select=id,flights_count,duration_seconds,distance_nm,updated_at");
    originalMilestones = await rows("flyboard_patch_milestones?patch_id=eq.many-wings&select=*");
    originalAward = await award();
    await mutate("flyboard_member_totals?flights_count=gt.0", { flights_count: 0 }, "PATCH");
    await mutate("roster_members", memberIds.map((key_id, index) => ({
      key_id, eaa_number: String(8000000 + index), member_type: "Regular", first_name: "Flyboard", last_name: `Test ${key_id}`,
      email: `flyboard-participant-${key_id}@example.com`, street_address_1: "1 Test Way", preferred_city: "Snohomish", preferred_state: "WA",
      zip_code: "98290", cell_phone: "555-0100", current_standing: "Active", current_joined_on_date: "2026-01-01", expiration_date: "2027-12-31", date_added: "2026-01-01",
    })));
    await mutate("flyboard_aircraft", { id: aircraftId, registration: "N900MW" });
  }, 30000);

  afterAll(async () => {
    await removeFixtures();
    await mutate("flyboard_patch_awards?patch_id=eq.many-wings&member_key_id=is.null", undefined, "DELETE");
    await mutate("flyboard_patch_milestones?patch_id=eq.many-wings", undefined, "DELETE");
    await mutate("flyboard_patch_milestones", originalMilestones);
    if (originalAward) await mutate("flyboard_patch_awards", originalAward);
    for (const total of originalTotals) await mutate(`flyboard_member_totals?id=eq.${total.id}`, { flights_count: total.flights_count, duration_seconds: total.duration_seconds, distance_nm: total.distance_nm, updated_at: total.updated_at }, "PATCH");
  }, 30000);

  it("does not count examples, anonymous flights or unconfirmed rental candidates", async () => {
    await mutate("flyboard_flights", [
      { id: "fb900000-0000-4000-8000-000000000010", aircraft_id: aircraftId, departure_time: "2026-12-05T20:00:00Z", arrival_time: "2026-12-05T21:00:00Z", flight_date: "2026-12-05", duration_seconds: 3600, distance_nm: 20, member_key_id: memberIds[0], counted: true },
      { id: "fb900000-0000-4000-8000-000000000011", aircraft_id: aircraftId, departure_time: "2026-12-06T20:00:00Z", arrival_time: "2026-12-06T21:00:00Z", flight_date: "2026-12-06", duration_seconds: 3600, distance_nm: 20, member_key_id: null, counted: false },
    ]);
    await mutate("flyboard_provider_observations", [
      { flight_id: "fb900000-0000-4000-8000-000000000010", provider: "example", provider_flight_key: "many-wings-example" },
      { flight_id: "fb900000-0000-4000-8000-000000000011", provider: "flyitaly", provider_flight_key: "many-wings-candidate" },
    ]);
    await mutate("rpc/flyboard_evaluate_chapter", { _flight: null });
    expect(await participantCount()).toBe(0);
    expect(await award()).toBeNull();
  });

  it.each([5, 10, 25, 50, 75, 100])("awards exactly the milestones supported by %i participants", async (count) => {
    await setParticipants(count);
    const reached = (await milestones()).filter((milestone: { earned_on: string | null }) => milestone.earned_on !== null).map((milestone: { threshold: number }) => milestone.threshold);
    expect(reached).toEqual([5, 10, 25, 50, 75, 100].filter((threshold) => threshold <= count));
    expect((await award()).detail).toBe(`reached ${count} participating members`);
  });

  it("counts a member once and does not create patch news again on repeat evaluation", async () => {
    const before = await award();
    await setParticipants(100);
    const after = await award();
    expect(after.updated_at).toBe(before.updated_at);
    expect(await participantCount()).toBe(100);
  });

  it("keeps all-time participation when detailed flights are removed", async () => {
    const before = await milestones();
    await mutate("flyboard_flights?id=eq.fb900000-0000-4000-8000-000000000010", undefined, "DELETE");
    await sync();
    expect(await participantCount()).toBe(100);
    expect(await milestones()).toEqual(before);
    expect((await award()).detail).toBe("reached 100 participating members");
  });

  it("corrects a mistaken rental milestone and preserves one still supported by other members", async () => {
    await setParticipants(4);
    await sync(true);
    expect(await award()).toBeNull();

    const fifth = await rentalFlight(memberIds[4], "20");
    expect(await participantCount()).toBe(5);
    expect((await award()).detail).toBe("reached 5 participating members");
    expect((await call("rpc/flyboard_remove_rental_flight", { _flight_id: fifth }, "POST", token)).status).toBe(204);
    expect(await participantCount()).toBe(4);
    expect(await award()).toBeNull();
    expect((await milestones()).every((milestone: { earned_on: string | null }) => milestone.earned_on === null)).toBe(true);

    await setParticipants(5);
    const sixth = await rentalFlight(memberIds[5], "21");
    expect(await participantCount()).toBe(6);
    expect((await call("rpc/flyboard_remove_rental_flight", { _flight_id: sixth }, "POST", token)).status).toBe(204);
    expect(await participantCount()).toBe(5);
    expect((await award()).detail).toBe("reached 5 participating members");
    expect((await milestones())[0].earned_on).not.toBeNull();

    const jacket = await call("rpc/flyboard_jackets", {}, "POST", token);
    const patch = jacket.data.chapter.find((item: { id: string }) => item.id === "many-wings");
    expect(patch.participation.count).toBe(5);
    expect(patch.earner).toBeNull();
  }, 30000);
});
