import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = "http://127.0.0.1:8001";
async function call(path: string, body?: unknown, token = key, method = body === undefined ? "GET" : "POST") {
  if (!key || !token) throw new Error("Draft test credentials unavailable");
  const response = await fetch(`${base}${path}`, { method, headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
const sessionPath = `${process.env.HOME}/.cache/lovable-auth/session.json`;
function sessionToken(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.access_token === "string") return record.access_token;
  for (const child of Object.values(record)) { const token = sessionToken(child); if (token) return token; }
  return undefined;
}
async function login() {
  const token = sessionToken(JSON.parse(readFileSync(sessionPath, "utf8")));
  if (!token) throw new Error("Run lovable auth-session with a test user before this suite");
  if ((await call("/rest/v1/rpc/flyboard_current_key_id", {}, token)).data !== 2010) throw new Error("Use the separate flight-claim test member for this suite");
  return token;
}
async function rows(path: string) { const result = await call(`/rest/v1/${path}`); if (result.status !== 200) throw new Error(`Draft read failed: ${path}`); return result.data; }
const ME = 2010;
const FIELD = "ELN";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
const date = new Date(Date.parse(`${today}T12:00:00Z`) - 2 * 86400000).toISOString().slice(0, 10);
const chapterTotals = async () => { const [t] = await rows("flyboard_chapter_totals?singleton=eq.true"); return { flights: t.flights_count, seconds: t.duration_seconds, nm: Number(t.distance_nm), journey: Number(t.journey_distance_nm) }; };
const memberTotals = async (member: number) => { const [t] = await rows(`flyboard_member_totals?member_key_id=eq.${member}`); return { flights: t?.flights_count ?? 0, seconds: t?.duration_seconds ?? 0, nm: Number(t?.distance_nm ?? 0) }; };
const patches = async (filter: string) => (await rows(`flyboard_patch_awards?${filter}&select=patch_id,tier`)).map((row: { patch_id: string; tier: number }) => `${row.patch_id}:${row.tier}`).sort();
async function rentalPlane(token: string) {
  const result = await call("/rest/v1/rpc/flyboard_register_tail", { _registration: "N99RT", _relationship: "rental" }, token);
  expect(result.status).toBe(200);
  return result.data as string;
}
async function candidate(aircraft: string, hour: number) {
  const result = await call("/rest/v1/flyboard_flights", { aircraft_id: aircraft, departure_time: `${date}T${hour}:00:00Z`, arrival_time: `${date}T${hour}:40:00Z`, flight_date: date, departure_field: "S43", arrival_field: FIELD, duration_seconds: 2400, distance_nm: 80, counted: false, processed_at: new Date().toISOString() });
  expect(result.status).toBe(201);
  return result.data[0].id as string;
}
async function cleanup(aircraft?: string) {
  if (!aircraft) return;
  await call(`/rest/v1/flyboard_flights?aircraft_id=eq.${aircraft}`, undefined, key, "DELETE");
  await call(`/rest/v1/flyboard_member_aircraft?aircraft_id=eq.${aircraft}`, undefined, key, "DELETE");
  await call(`/rest/v1/flyboard_aircraft?id=eq.${aircraft}`, undefined, key, "DELETE");
}

describe.skipIf(!key || !existsSync(sessionPath))("Flyboard rental flight removal in this draft", () => {
  it("lets a member remove a rental flight added by mistake and leaves nothing behind", async () => {
    const token = await login();
    let aircraft: string | undefined;
    try {
      aircraft = await rentalPlane(token);
      const id = await candidate(aircraft, 20);
      expect(await rows(`flyboard_field_totals?field_ident=eq.${FIELD}`)).toEqual([]);
      const before = { chapter: await chapterTotals(), member: await memberTotals(ME), mine: await patches(`member_key_id=eq.${ME}`), chapterPatches: await patches("member_key_id=is.null") };

      expect((await call("/rest/v1/rpc/flyboard_claim_flight", { _flight_id: id }, token)).status).toBe(204);
      expect((await chapterTotals()).journey).toBeCloseTo(before.chapter.journey + 80);
      expect((await rows(`flyboard_patch_awards?flight_id=eq.${id}`)).length).toBeGreaterThan(0);
      const listed = (await call("/rest/v1/rpc/flyboard_rental_flights", {}, token)).data.find((row: { id: string }) => row.id === id);
      expect(listed).toMatchObject({ own: true, registration: "N99RT", member_name: null });

      expect((await call("/rest/v1/rpc/flyboard_remove_rental_flight", { _flight_id: id }, token)).status).toBe(204);
      const [flight] = await rows(`flyboard_flights?id=eq.${id}`);
      expect(flight).toMatchObject({ member_key_id: null, is_rental: false, counted: false });
      expect(await chapterTotals()).toEqual(before.chapter);
      expect(await memberTotals(ME)).toEqual(before.member);
      expect(await rows(`flyboard_field_totals?field_ident=eq.${FIELD}`)).toEqual([]);
      expect(await rows(`flyboard_member_field_totals?member_key_id=eq.${ME}&field_ident=eq.${FIELD}`)).toEqual([]);
      expect(await rows(`flyboard_route_totals?arrival_field=eq.${FIELD}`)).toEqual([]);
      expect(await rows(`flyboard_patch_awards?flight_id=eq.${id}`)).toEqual([]);
      expect(await patches(`member_key_id=eq.${ME}`)).toEqual(before.mine);
      expect(await patches("member_key_id=is.null")).toEqual(before.chapterPatches);
      expect((await call("/rest/v1/rpc/flyboard_chart_flights", {}, token)).data.some((row: { id: string }) => row.id === id)).toBe(false);
      expect((await call("/rest/v1/rpc/flyboard_rental_flights", {}, token)).data.some((row: { id: string }) => row.id === id)).toBe(false);
      // The flight is a candidate again, so the right one can be picked.
      const again = (await call("/rest/v1/rpc/flyboard_matching_flights", { _aircraft_id: aircraft, _date: date }, token)).data.find((row: { id: string }) => row.id === id);
      expect(again.taken).toBe(false);
      expect((await call("/rest/v1/rpc/flyboard_remove_rental_flight", { _flight_id: id }, token)).status).toBe(400);
    } finally { await cleanup(aircraft); }
  });

  it("lets an officer remove another member's rental flight without naming a hidden member", async () => {
    const token = await login();
    let aircraft: string | undefined;
    try {
      aircraft = await rentalPlane(token);
      for (const [member, name, hour] of [[1001, "Karen Holloway", 18], [1002, null, 21]] as const) {
        const id = await candidate(aircraft, hour);
        const before = { chapter: await chapterTotals(), member: await memberTotals(member) };
        await call(`/rest/v1/flyboard_flights?id=eq.${id}`, { member_key_id: member, is_rental: true }, key, "PATCH");
        expect((await call("/rest/v1/rpc/flyboard_count_flight", { _flight_id: id })).status).toBe(204);
        expect((await call("/rest/v1/rpc/flyboard_attribute_flight", { _flight_id: id, _member_key_id: member })).status).toBe(204);
        expect((await memberTotals(member)).flights).toBe(before.member.flights + 1);

        const listed = (await call("/rest/v1/rpc/flyboard_rental_flights", {}, token)).data.find((row: { id: string }) => row.id === id);
        expect(listed).toMatchObject({ own: false, member_name: name, registration: name ? "N99RT" : null });
        expect((await call("/rest/v1/rpc/flyboard_remove_rental_flight", { _flight_id: id }, token)).status).toBe(204);
        expect(await chapterTotals()).toEqual(before.chapter);
        expect(await memberTotals(member)).toEqual(before.member);
        expect((await rows(`flyboard_flights?id=eq.${id}`))[0]).toMatchObject({ member_key_id: null, counted: false });
      }
    } finally { await cleanup(aircraft); }
  });

  it("refuses flights that are not rental flights and callers who are not signed in", async () => {
    const token = await login();
    const id = "fb100000-0000-4000-8000-000000000001";
    const [flight] = await rows(`flyboard_flights?id=eq.${id}`);
    expect(flight.is_rental).toBe(false);
    expect((await call("/rest/v1/rpc/flyboard_remove_rental_flight", { _flight_id: id }, token)).status).toBe(400);
    expect((await rows(`flyboard_flights?id=eq.${id}`))[0].member_key_id).toBe(flight.member_key_id);
    const anon = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
    if (anon) expect([401, 403, 404]).toContain((await call("/rest/v1/rpc/flyboard_rental_flights", {}, anon)).status);
  });
});
