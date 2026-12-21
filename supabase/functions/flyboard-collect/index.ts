import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { flightDistanceNm, requireApprovedProvider } from "../_shared/flyboard/providers.ts";
import { collectionAircraftFilter, SCHEDULED_TIME_BUDGET_MS, scheduledRunStatus } from "../_shared/flyboard/collection.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import airports from "../_shared/flyboard/airports.json" with { type: "json" };

const schema = z.object({
  aircraftId: z.string().uuid().optional(),
  days: z.number().int().min(1).max(7).default(7),
});

const respond = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  const authorization = request.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!authorization?.startsWith("Bearer ")) return respond({ error: "Sign in required" }, 401);
  if (!url || !serviceKey || !publicKey) return respond({ error: "Service configuration unavailable" }, 503);
  const admin = createClient(url, serviceKey);
  // The nightly schedule authenticates with the managed scheduling credential.
  const scheduled = authenticateCronRequest(request) === null;
  const internal = scheduled || authorization.slice(7) === serviceKey;
  if (!internal) {
    const caller = createClient(url, publicKey, { global: { headers: { Authorization: authorization } } });
    const { data, error } = await caller.auth.getUser(authorization.slice(7));
    if (error || !data.user) return respond({ error: "Sign in required" }, 401);
    const { data: allowed } = await caller.rpc("flyboard_is_officer");
    if (!allowed) return respond({ error: "Officer access required" }, 403);
  }
  const input = schema.safeParse(await request.json().catch(() => ({})));
  if (!input.success) return respond({ error: "Choose an aircraft and one to seven days" }, 400);

  const { data: configuration, error: configurationError } = await admin.from("flyboard_config").select("active_provider").eq("singleton", true).single();
  if (configurationError) return respond({ error: "Flight-source configuration unavailable" }, 503);
  let provider;
  try {
    provider = requireApprovedProvider(configuration.active_provider, Deno.env.get("FLYITALY_ADSB_API_KEY"));
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : "Provider not configured" }, 503);
  }

  const [filterColumn, filterValue] = collectionAircraftFilter(input.data.aircraftId);
  const query = admin.from("flyboard_member_aircraft").select("aircraft_id,aircraft:flyboard_aircraft(id,registration,icao24)").eq(filterColumn, filterValue);
  const { data: links, error: linksError } = await query;
  if (linksError) return respond({ error: "Aircraft could not be loaded" }, 503);
  const unique = new Map<string, { id: string; registration: string; icao24: string | null }>();
  for (const link of links ?? []) {
    const aircraft = Array.isArray(link.aircraft) ? link.aircraft[0] : link.aircraft;
    if (aircraft) unique.set(aircraft.id, aircraft);
  }
  if (input.data.aircraftId && unique.size === 0) return respond({ error: "Save this aircraft before looking up its flights" }, 404);
  // Keep a manual run bounded; a future nightly coordinator can batch a large chapter fleet.
  if (unique.size > 12 && !input.data.aircraftId && !scheduled) return respond({ error: "Choose one aircraft for this update" }, 400);

  const { data: run, error: runError } = await admin.from("flyboard_sync_runs").insert({ provider: provider.name, status: "running" }).select("id").single();
  if (runError) return respond({ error: "Update could not be started" }, 503);
  let added = 0;
  let checked = 0;
  const failed: string[] = [];
  let skipped = 0;
  const startedAt = Date.now();
  try {
    const date = new Date();
    const to = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - 1)).toISOString().slice(0, 10);
    const from = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - input.data.days)).toISOString().slice(0, 10);
    const fields = new Map(airports.map((airport) => [airport.ident, airport]));
    for (const aircraft of unique.values()) {
      // A scheduled run stops starting new aircraft near the time limit; the next night covers them.
      if (scheduled && Date.now() - startedAt > SCHEDULED_TIME_BUDGET_MS) { skipped += 1; continue; }
      try {
      let icao24 = aircraft.icao24;
      if (!icao24) {
        const { data, error } = await admin.rpc("flyboard_icao24", { _registration: aircraft.registration });
        if (error) throw new Error("Aircraft registration could not be converted");
        icao24 = data;
      }
      if (!icao24) continue;
      const flights = await provider.flights(icao24, from, to);
      const neededFields = [...new Set(flights.flatMap((flight) => [flight.departureField, flight.arrivalField]).filter((ident): ident is string => Boolean(ident)))];
      const referenceRows = neededFields.flatMap((ident) => fields.get(ident) ? [fields.get(ident)] : []);
      if (referenceRows.length) {
        const { error } = await admin.from("flyboard_airports").upsert(referenceRows, { onConflict: "ident", ignoreDuplicates: true });
        if (error) throw new Error("Field references could not be prepared");
      }
      const tracks = new Map();
      for (const flight of flights) {
        const day = new Date(flight.departureTime * 1000).toISOString().slice(0, 10);
        if (!tracks.has(day)) {
          // Track availability is optional; failure falls back to a straight-line distance.
          tracks.set(day, await provider.track(icao24, day).catch(() => []));
        }
        flight.track = tracks.get(day);
        const { data, error } = await admin.rpc("flyboard_process_flight", {
          _provider: provider.name,
          _provider_key: flight.providerKey,
          _flight: {
            aircraft_id: aircraft.id,
            departure_time: new Date(flight.departureTime * 1000).toISOString(),
            arrival_time: new Date(flight.arrivalTime * 1000).toISOString(),
            departure_field: flight.departureField,
            arrival_field: flight.arrivalField,
            distance_nm: Math.round(flightDistanceNm(flight, fields) * 100) / 100,
            track_points: flight.track.filter((point) => point.time >= flight.departureTime && point.time <= flight.arrivalTime),
          },
        });
        if (error) throw new Error("A flight could not be processed");
        if (data?.added) added += 1;
      }
      checked += 1;
      } catch (error) {
        // On a scheduled run one aircraft's failure must not stop the rest of the fleet.
        if (!scheduled) throw error;
        failed.push(aircraft.registration);
      }
    }
    const { error: cleanupError } = await admin.rpc("flyboard_cleanup_flights");
    if (cleanupError) throw new Error("History cleanup could not complete");
    const status = scheduledRunStatus(checked, failed.length);
    await admin.from("flyboard_sync_runs").update({ status, completed_at: new Date().toISOString(), flights_added: added, error_message: failed.length ? `${failed.length} aircraft could not be updated` : null, details: { checked, from, to, scheduled, failed, skipped } }).eq("id", run.id);
    return respond({ added, checked, failed: failed.length, skipped, from, to, provider: provider.name }, status === "failed" ? 503 : 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Flight update unavailable";
    await admin.from("flyboard_sync_runs").update({ status: "failed", completed_at: new Date().toISOString(), flights_added: added, error_message: message, details: { checked } }).eq("id", run.id);
    return respond({ error: message, added, checked }, 503);
  }
});