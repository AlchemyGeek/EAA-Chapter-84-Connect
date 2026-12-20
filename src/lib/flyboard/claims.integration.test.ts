import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const base = "http://127.0.0.1:8001";
async function call(path: string, body?: unknown, token = key, method = body === undefined ? "GET" : "POST") {
  if (!key || !token) throw new Error("Draft test credentials unavailable");
  const response = await fetch(`${base}${path}`, { method, headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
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
  const identity = await call("/rest/v1/rpc/flyboard_current_key_id", {}, token);
  if (identity.data !== 2010) throw new Error("Use the separate flight-claim test member for this suite");
  return token;
}
async function rows(path: string) { const result = await call(`/rest/v1/${path}`); if (result.status !== 200) throw new Error("Draft read failed"); return result.data; }

describe.skipIf(!key || !existsSync(sessionPath))("Flyboard claim security in this draft", () => {
  it("rejects today's flight date server-side but accepts exactly 30 days", async () => {
    const token = await login();
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
    const date = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
    expect((await call("/rest/v1/rpc/flyboard_validate_claim_date", { _date: date(0) }, token)).status).toBe(400);
    expect((await call("/rest/v1/rpc/flyboard_validate_claim_date", { _date: date(30) }, token)).status).toBe(204);
    expect((await call("/rest/v1/rpc/flyboard_validate_claim_date", { _date: date(31) }, token)).status).toBe(400);
  });
  it("omits hidden names, tails, and identifiers from visitor history", async () => {
    const token = await login();
    const result = await call("/rest/v1/rpc/flyboard_field_visitors", { _field: "HQM" }, token);
    expect(result.status).toBe(200);
    expect(result.data.member_count).toBe(1);
    expect(result.data.first_name).toBeNull();
    expect(result.data.visitors).toEqual([]);
    expect((await call("/rest/v1/flyboard_member_field_totals?member_key_id=eq.1002", undefined, token)).data).toEqual([]);
  });
  it("only returns matching flights for a registered aircraft", async () => {
    const token = await login();
    const [flight] = await rows("flyboard_flights?id=eq.fb100000-0000-4000-8000-000000000001");
    const result = await call("/rest/v1/rpc/flyboard_matching_flights", { _aircraft_id: flight.aircraft_id, _date: flight.flight_date }, token);
    expect(result.status).toBe(400);
  });
  it("attributes a shared flight once without increasing chapter totals", async () => {
    const token = await login();
    expect((await call("/rest/v1/rpc/flyboard_register_tail", { _registration: "N84AS", _relationship: "owned" }, token)).status).toBe(200);
    const id = "fb200000-0000-4000-8000-000000000002";
    const [flight] = await rows(`flyboard_flights?id=eq.${id}`);
    const [before] = await rows("flyboard_member_totals?member_key_id=eq.2010");
    const [chapter] = await rows("flyboard_chapter_totals?singleton=eq.true");
    const [field] = await rows("flyboard_field_totals?field_ident=eq.PAE");
    expect(flight.member_key_id).toBeNull();
    try {
      expect((await call("/rest/v1/rpc/flyboard_claim_flight", { _flight_id: id }, token)).status).toBe(204);
      expect((await call("/rest/v1/rpc/flyboard_claim_flight", { _flight_id: id }, token)).status).toBe(400);
      expect((await rows("flyboard_member_totals?member_key_id=eq.2010"))[0].flights_count).toBe((before?.flights_count ?? 0) + 1);
      expect((await rows("flyboard_chapter_totals?singleton=eq.true"))[0].flights_count).toBe(chapter.flights_count);
    } finally {
      await call(`/rest/v1/flyboard_flights?id=eq.${id}`, { member_key_id: null, is_rental: flight.is_rental }, key, "PATCH");
      if (before) await call("/rest/v1/flyboard_member_totals?member_key_id=eq.2010", before, key, "PATCH");
      else await call("/rest/v1/flyboard_member_totals?member_key_id=eq.2010", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_member_field_totals?member_key_id=eq.2010&field_ident=eq.PAE", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_route_totals?member_key_id=eq.2010&arrival_field=eq.PAE", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_field_totals?field_ident=eq.PAE", field, key, "PATCH");
    }
  });
  it("keeps a hidden member's own visitor history visible", async () => {
    const token = await login();
    const id = "fb200000-0000-4000-8000-000000000002";
    const [settings] = await rows("flyboard_member_settings?key_id=eq.2010");
    const [field] = await rows("flyboard_field_totals?field_ident=eq.PAE");
    try {
      await call("/rest/v1/flyboard_member_settings?key_id=eq.2010", { show_name: false }, key, "PATCH");
      expect((await call("/rest/v1/rpc/flyboard_claim_flight", { _flight_id: id }, token)).status).toBe(204);
      const result = await call("/rest/v1/rpc/flyboard_field_visitors", { _field: "PAE" }, token);
      const own = result.data.visitors.find((row: { key_id: number }) => row.key_id === 2010);
      expect(own.own).toBe(true);
      expect(own.registration).toBe("N84AS");
    } finally {
      await call(`/rest/v1/flyboard_flights?id=eq.${id}`, { member_key_id: null }, key, "PATCH");
      await call("/rest/v1/flyboard_member_totals?member_key_id=eq.2010", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_member_field_totals?member_key_id=eq.2010&field_ident=eq.PAE", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_route_totals?member_key_id=eq.2010&arrival_field=eq.PAE", undefined, key, "DELETE");
      await call("/rest/v1/flyboard_member_settings?key_id=eq.2010", { show_name: settings?.show_name ?? true }, key, "PATCH");
      await call("/rest/v1/flyboard_field_totals?field_ident=eq.PAE", field, key, "PATCH");
    }
  });
  it("dismisses a shared suggestion for only the dismissing member", async () => {
    const token = await login();
    const id = "fb200000-0000-4000-8000-000000000002";
    try {
      expect((await call("/rest/v1/rpc/flyboard_dismiss_flight", { _flight_id: id }, token)).status).toBe(204);
      expect((await call("/rest/v1/rpc/flyboard_shared_flights", {}, token)).data.some((row: { id: string }) => row.id === id)).toBe(false);
      expect((await rows(`flyboard_flight_dismissals?flight_id=eq.${id}`)).map((row: { key_id: number }) => row.key_id)).toEqual([2010]);
    } finally { await call(`/rest/v1/flyboard_flight_dismissals?flight_id=eq.${id}&key_id=eq.2010`, undefined, key, "DELETE"); }
  });
});