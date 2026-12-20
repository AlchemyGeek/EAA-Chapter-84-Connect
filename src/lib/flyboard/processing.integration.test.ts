// Run against the isolated draft only, with the service credential supplied by the sandbox.
import { describe, expect, it } from "vitest";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const localOrigin = "http://127.0.0.1:8001";

async function request(path: string, body?: unknown) {
  if (!key) throw new Error("Draft test credential unavailable");
  const response = await fetch(`${localOrigin}/rest/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`Draft test request failed (${response.status})`);
  return result;
}

describe.skipIf(!key)("Flyboard isolated processing", () => {
  it("counts an existing flight only once when another provider reports it", async () => {
    const [flight] = await request("flyboard_flights?id=eq.fb100000-0000-4000-8000-000000000001&select=*");
    expect(flight).toBeDefined();
    const [before] = await request("flyboard_chapter_totals?singleton=eq.true&select=flights_count,distance_nm,journey_distance_nm");
    const result = await request("rpc/flyboard_process_flight", {
      _flight: flight,
      _provider: "flyitaly",
      _provider_key: "isolated-repeatable-example-flight-1",
    });
    expect(result.added).toBe(false);
    expect(result.id).toBe("fb100000-0000-4000-8000-000000000001");
    const [after] = await request("flyboard_chapter_totals?singleton=eq.true&select=flights_count,distance_nm,journey_distance_nm");
    expect(after.flights_count).toBe(before.flights_count);
    expect(after.distance_nm).toBe(before.distance_nm);
    expect(after.journey_distance_nm).toBe(before.journey_distance_nm);
  });

  it("retries the same provider observation without adding any flight", async () => {
    const [flight] = await request("flyboard_flights?id=eq.fb100000-0000-4000-8000-000000000001&select=*");
    const first = await request("rpc/flyboard_process_flight", { _flight: flight, _provider: "flyitaly", _provider_key: "isolated-idempotency-example-flight-1" });
    const second = await request("rpc/flyboard_process_flight", { _flight: flight, _provider: "flyitaly", _provider_key: "isolated-idempotency-example-flight-1" });
    expect(first.added).toBe(false);
    expect(second.added).toBe(false);
    expect(first.id).toBe(second.id);
  });

  it("validates transponder identity server-side", async () => {
    expect(await request("rpc/flyboard_icao24", { _registration: "N456TS" })).toBe("a58a20");
  });

  it("credits new recorded flights immediately before member launch", async () => {
    const [configuration] = await request("flyboard_config?singleton=eq.true&select=member_launch_date");
    expect(configuration.member_launch_date).toBeNull();
    const [totals] = await request("flyboard_chapter_totals?singleton=eq.true");
    // A member-owned aircraft: its flights are chapter flights as soon as they are recorded.
    const [fixture] = await request("flyboard_flights?id=eq.fb200000-0000-4000-8000-000000000002");
    const departure = new Date(Date.now() - 15 * 86400000).toISOString();
    const arrival = new Date(Date.parse(departure) + 3600000).toISOString();
    const providerKey = `immediate-journey-test-${Date.now()}`;
    const input = { _flight: { aircraft_id: fixture.aircraft_id, departure_time: departure, arrival_time: arrival, distance_nm: 37.5, track_points: [] }, _provider: "flyitaly", _provider_key: providerKey };
    let id: string | undefined;
    const mutate = async (path: string, method: string, body?: unknown) => {
      if (!key) throw new Error("Draft test credential unavailable");
      const response = await fetch(`${localOrigin}/rest/v1/${path}`, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (!response.ok) throw new Error(`Draft fixture cleanup failed (${response.status})`);
    };
    try {
      const result = await request("rpc/flyboard_process_flight", input);
      id = result.id;
      expect(result.added).toBe(true);
      const [after] = await request("flyboard_chapter_totals?singleton=eq.true&select=journey_distance_nm");
      expect(Number(after.journey_distance_nm)).toBeCloseTo(Number(totals.journey_distance_nm) + 37.5, 2);
      expect((await request("rpc/flyboard_process_flight", input)).added).toBe(false);
      const [retry] = await request("flyboard_chapter_totals?singleton=eq.true&select=journey_distance_nm");
      expect(Number(retry.journey_distance_nm)).toBe(Number(after.journey_distance_nm));
      // Retention removes the detailed flight, not the chapter's accumulated miles.
      if (id) await mutate(`flyboard_flights?id=eq.${id}`, "DELETE");
      const [retained] = await request("flyboard_chapter_totals?singleton=eq.true&select=journey_distance_nm");
      expect(Number(retained.journey_distance_nm)).toBe(Number(after.journey_distance_nm));
    } finally {
      if (id) await mutate(`flyboard_flights?id=eq.${id}`, "DELETE");
      await mutate("flyboard_chapter_totals?singleton=eq.true", "PATCH", totals);
    }
  });

  it("counts a rental-only aircraft's flight only once it is confirmed", async () => {
    const [totals] = await request("flyboard_chapter_totals?singleton=eq.true");
    const [fixture] = await request("flyboard_flights?id=eq.fb200000-0000-4000-8000-000000000001");
    const owners = await request(`flyboard_member_aircraft?aircraft_id=eq.${fixture.aircraft_id}&relationship=eq.owned&select=key_id`);
    expect(owners).toHaveLength(0);
    const departure = new Date(Date.now() - 16 * 86400000).toISOString();
    const arrival = new Date(Date.parse(departure) + 3600000).toISOString();
    const input = { _flight: { aircraft_id: fixture.aircraft_id, departure_time: departure, arrival_time: arrival, distance_nm: 2400, track_points: [] }, _provider: "flyitaly", _provider_key: `rental-candidate-test-${Date.now()}` };
    const mutate = async (path: string, method: string, body?: unknown) => {
      if (!key) throw new Error("Draft test credential unavailable");
      const response = await fetch(`${localOrigin}/rest/v1/${path}`, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (!response.ok) throw new Error(`Draft fixture cleanup failed (${response.status})`);
    };
    const chapter = async () => (await request("flyboard_chapter_totals?singleton=eq.true&select=flights_count,journey_distance_nm"))[0];
    let id: string | undefined;
    try {
      const result = await request("rpc/flyboard_process_flight", input);
      id = result.id;
      expect(result.added).toBe(true);
      const [stored] = await request(`flyboard_flights?id=eq.${id}&select=counted,member_key_id`);
      expect(stored).toEqual({ counted: false, member_key_id: null });
      const unconfirmed = await chapter();
      expect(unconfirmed.flights_count).toBe(totals.flights_count);
      expect(Number(unconfirmed.journey_distance_nm)).toBe(Number(totals.journey_distance_nm));
      // Confirming counts the flight exactly once.
      await mutate("rpc/flyboard_count_flight", "POST", { _flight_id: id });
      await mutate("rpc/flyboard_count_flight", "POST", { _flight_id: id });
      const confirmed = await chapter();
      expect(confirmed.flights_count).toBe(totals.flights_count + 1);
      expect(Number(confirmed.journey_distance_nm)).toBeCloseTo(Number(totals.journey_distance_nm) + 2400, 2);
    } finally {
      if (id) await mutate(`flyboard_flights?id=eq.${id}`, "DELETE");
      await mutate("flyboard_chapter_totals?singleton=eq.true", "PATCH", totals);
    }
  });

  it("keeps example provenance even when a provider also reports the example flight", async () => {
    const observations = await request("flyboard_provider_observations?flight_id=eq.fb100000-0000-4000-8000-000000000001&select=provider");
    expect(observations.map((row: { provider: string }) => row.provider)).toContain("example");
  });
});