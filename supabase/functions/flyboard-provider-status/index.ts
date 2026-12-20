import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const requestSchema = z.object({ action: z.enum(["status", "probe"]).default("status") });

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !publicKey) return reply({ error: "Service configuration unavailable" }, 503);
  const caller = createClient(url, publicKey, { global: { headers: { Authorization: authorization } } });
  const { data: auth, error: authError } = await caller.auth.getUser(authorization.slice(7));
  if (authError || !auth.user) return reply({ error: "Sign in required" }, 401);
  const { data: allowed, error: accessError } = await caller.rpc("flyboard_is_officer");
  if (accessError || !allowed) return reply({ error: "Officer access required" }, 403);

  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply({ error: "Choose status or probe" }, 400);
  const key = Deno.env.get("FLYITALY_ADSB_API_KEY");
  const status = {
    flyitaly: { configured: Boolean(key), historyDays: 7, accessible: null as boolean | null, httpStatus: null as number | null },
    opensky: { enabled: false, reason: "Written operational-use approval required" },
  };
  if (body.data.action === "status" || !key) return reply(status);

  try {
    // A documented read-only coverage lookup; no member aircraft are sent.
    const response = await fetch("https://api.flyitalyadsb.com/v2/lat/47.9083/lon/-122.2815/dist/50", {
      headers: { "X-Api-Key": key, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    status.flyitaly.accessible = response.ok;
    status.flyitaly.httpStatus = response.status;
    await response.body?.cancel();
    return reply(status);
  } catch {
    return reply({ ...status, flyitaly: { ...status.flyitaly, accessible: false }, error: "Flight provider could not be reached" });
  }
});