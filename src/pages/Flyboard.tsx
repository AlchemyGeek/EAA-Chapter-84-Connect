import { useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPinned, Search, MessageCircle, Award, Plane } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTrackEngagement } from "@/hooks/useTrackEngagement";
import { FlyboardMap } from "@/components/flyboard/FlyboardMap";
import type { FlyboardAirport, FlyboardRoute } from "@/components/flyboard/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProviderStatus } from "@/components/flyboard/ProviderStatus";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { flightPath } from "@/lib/flyboard/flightPaths";
import { DEFAULT_MY_FLIGHTS_ONLY, FLIGHT_PERIODS, flightPeriod, flightsInPeriod, flightsInScope } from "@/lib/flyboard/flightVisibility";
import { FieldVisitors } from "@/components/flyboard/FieldVisitors";
import { FlightClaims } from "@/components/flyboard/FlightClaims";
import { AircraftSettings } from "@/components/flyboard/AircraftSettings";
import { ChapterJourney } from "@/components/flyboard/ChapterJourney";
import { Lately } from "@/components/flyboard/Lately";
import { VisitGreeting } from "@/components/flyboard/VisitGreeting";
import { Jackets } from "@/components/flyboard/Jackets";
import { WelcomeMoment } from "@/components/flyboard/WelcomeMoment";
import { ChapterPatchBanner, PatchCelebration } from "@/components/flyboard/PatchNews";
import referenceAirports from "../../supabase/functions/_shared/flyboard/airports.json";
import { FlyboardWelcome } from "@/components/flyboard/FlyboardWelcome";

export default function Flyboard() {
  useTrackEngagement("page_view:flyboard");
  const { user, loading, isOfficerOrAbove } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = ["chart", "aircraft", "badges", "advice"].includes(params.get("tab") ?? "") ? params.get("tab")! : "chart";
  const setTab = (value: string) => setParams((previous) => { const next = new URLSearchParams(previous); next.set("tab", value); return next; });
  const [search, setSearch] = useState("");
  const [selectedAirport, setSelectedAirport] = useState<FlyboardAirport | null>(null);
  const [showExamples, setShowExamples] = useState(false);
  const myFlightsOnly = params.get("mine") === "true" || DEFAULT_MY_FLIGHTS_ONLY;
  const days = flightPeriod(params.get("days"));
  const setFilter = (key: string, value: string) => setParams((previous) => { const next = new URLSearchParams(previous); next.set(key, value); return next; });
  const setMyFlightsOnly = (value: boolean) => setFilter("mine", String(value));

  const { data: member } = useQuery({
    queryKey: ["flyboard-member", user?.email],
    enabled: !!user?.email,
    queryFn: async () => {
      const email = user?.email?.trim();
      if (!email) return null;
      const { data, error } = await supabase.from("roster_members").select("key_id,first_name").ilike("email", email).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: airports = [], isLoading, error: airportsError } = useQuery<FlyboardAirport[]>({
    queryKey: ["flyboard-airports"],
    enabled: isOfficerOrAbove,
    queryFn: async () => {
      const { data, error } = await supabase.from("flyboard_airports").select("*").eq("is_washington", true).order("ident");
      if (error) throw error;
      return data?.length ? data : referenceAirports.filter((airport) => airport.is_washington);
    },
  });

  const { data: routeRows = [], error: flightsError } = useQuery({
    queryKey: ["flyboard-routes"],
    enabled: isOfficerOrAbove,
    queryFn: async () => {
      const rows: { id: string; departure_field: string; arrival_field: string; flight_date: string; own: boolean; example: boolean; track_points: unknown }[] = [];
      for (;;) {
        const { data, error } = await supabase.rpc("flyboard_chart_flights").range(rows.length, rows.length + 499);
        if (error) throw error;
        if (!data?.length) return rows;
        rows.push(...data);
      }
    },
  });

  const { data: lastUpdate } = useQuery({
    queryKey: ["flyboard-last-update"],
    enabled: isOfficerOrAbove,
    queryFn: async () => {
      const { data, error } = await supabase.from("flyboard_sync_runs").select("provider,completed_at").eq("status", "completed").order("completed_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const routes = useMemo<FlyboardRoute[]>(() => {
    const byIdent = new Map<string, FlyboardAirport>(referenceAirports.map((airport) => [airport.ident, airport]));
    for (const airport of airports) byIdent.set(airport.ident, airport);
    return routeRows.flatMap((row) => {
      const from = byIdent.get(row.departure_field) ?? null;
      const to = byIdent.get(row.arrival_field) ?? null;
      return [{ id: row.id, from, to, count: 1, own: row.own, example: row.example, date: row.flight_date, ...flightPath(row.track_points, from, to) }];
    });
  }, [airports, member?.key_id, routeRows]);

  const welcomeRoutes = useMemo(() => {
    return flightsInPeriod(routes, 30).filter((route) => route.own && !route.example).sort((a, b) => a.date.localeCompare(b.date));
  }, [routes]);
  const scopedRoutes = useMemo(() => flightsInPeriod(flightsInScope(routes, myFlightsOnly), days), [routes, myFlightsOnly, days]);
  const displayedRoutes = useMemo(() => scopedRoutes.filter((route) => showExamples || !route.example), [scopedRoutes, showExamples]);
  const exampleCount = scopedRoutes.filter((route) => route.example).length;
  const realCount = scopedRoutes.length - exampleCount;
  const unavailablePaths = displayedRoutes.filter((route) => !route.example && route.positions.length < 2).length;

  const mapAirports = useMemo(() => {
    const fields = new Map(airports.map((airport) => [airport.ident, airport]));
    for (const route of displayedRoutes) {
      if (route.from) fields.set(route.from.ident, route.from);
      if (route.to) fields.set(route.to.ident, route.to);
    }
    return [...fields.values()];
  }, [airports, displayedRoutes]);

  const { data: adviceAirports = [], isLoading: visitsLoading, error: visitsError } = useQuery<FlyboardAirport[]>({
    queryKey: ["flyboard-visited-airports"],
    enabled: isOfficerOrAbove && tab === "advice",
    queryFn: async () => {
      const rows: FlyboardAirport[] = [];
      for (;;) {
        const { data, error } = await supabase.rpc("flyboard_visited_airports").range(rows.length, rows.length + 499);
        if (error) throw error;
        if (!data?.length) return rows;
        rows.push(...data.map((airport) => ({ ...airport, elevation_ft: null, state: null, public_use: true, runway_surface: null, passport_region: null, is_passport: false, is_washington: false })));
      }
    },
  });

  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];
    return referenceAirports.filter((airport) => airport.ident.toLowerCase().includes(query) || airport.name.toLowerCase().includes(query)).slice(0, 6);
  }, [search]);

  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading Flyboard…</div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (!isOfficerOrAbove) return <Navigate to="/home" replace />;

  const chooseAirport = (airport: FlyboardAirport) => {
    setSelectedAirport(airport);
    setTab("advice");
    setSearch("");
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-base font-medium text-muted-foreground">Officer preview</p>
          <h1 className="text-3xl font-bold">Flyboard</h1>
          <p className="mt-1 text-base text-muted-foreground">Welcome back{member?.first_name ? `, ${member.first_name}` : ""}.</p>
          {member && <VisitGreeting keyId={member.key_id} />}
        </div>

      </header>

      <FlyboardWelcome userId={user.id} />
      {member && <PatchCelebration keyId={member.key_id} />}
      <Tabs value={tab} onValueChange={setTab} className="space-y-5">
        <TabsList aria-label="What would you like to do?" className="grid h-auto w-full grid-cols-2 gap-1 rounded-lg border-[0.5px] p-1 sm:grid-cols-4">
          <TabsTrigger value="chart" className="min-h-12 gap-2 whitespace-normal text-base data-[state=active]:shadow-none"><MapPinned className="h-5 w-5 shrink-0" />Flight chart</TabsTrigger>
          <TabsTrigger value="badges" className="min-h-12 gap-2 whitespace-normal text-base data-[state=active]:shadow-none"><Award className="h-5 w-5 shrink-0" />Badges &amp; jackets</TabsTrigger>
          <TabsTrigger value="aircraft" className="min-h-12 gap-2 whitespace-normal text-base data-[state=active]:shadow-none"><Plane className="h-5 w-5 shrink-0" />Aircraft &amp; logging</TabsTrigger>
          <TabsTrigger value="advice" className="min-h-12 gap-2 whitespace-normal text-base data-[state=active]:shadow-none"><MessageCircle className="h-5 w-5 shrink-0" />Ask a member</TabsTrigger>
        </TabsList>
        <TabsContent value="advice" className="space-y-5">
          <section aria-labelledby="flyboard-advice-heading" className="space-y-3">
            <h2 id="flyboard-advice-heading" className="text-2xl font-semibold">Planning a flight? Ask a member who's been.</h2>
            <p className="max-w-3xl text-base text-muted-foreground">Find chapter members who have visited an unfamiliar airport. Ask about the field, the route, fuel, tie-downs, or local tips.</p>
          <div className="relative w-full max-w-2xl">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search any airport by identifier or name" aria-label="Search fields by identifier or name" className="pl-9 text-base" onKeyDown={(event) => { if (event.key === "Escape") setSearch(""); }} />
            {matches.length > 0 && (
              <div className="absolute z-[600] mt-1 w-full overflow-hidden rounded-md border bg-popover text-popover-foreground">
                {matches.map((airport) => (
                  <Button key={airport.ident} variant="ghost" onClick={() => chooseAirport(airport)} className="flex h-auto min-h-[44px] w-full items-center justify-start gap-3 rounded-none px-3 py-2 text-left whitespace-normal">
                    <span className="w-12 shrink-0 font-mono text-base font-semibold">{airport.ident}</span><span className="text-base">{airport.name}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
            {search.trim() && matches.length === 0 && <p className="text-base text-muted-foreground">No matching airports. Try another identifier or name.</p>}
            <p className="text-base text-muted-foreground">Search anywhere in the airport list, or tap an airport dot on the map to find members to ask.</p>
          </section>
          {selectedAirport && <FieldVisitors key={selectedAirport.ident} airport={selectedAirport} onClose={() => setSelectedAirport(null)} />}
          {visitsLoading && <p role="status" className="text-base text-muted-foreground">Loading all-time airport visits…</p>}
          {visitsError && <p role="alert" className="text-base text-destructive">Airport visits could not be loaded. Please try again.</p>}
          {!visitsLoading && !visitsError && <p className="text-base text-muted-foreground">{adviceAirports.length ? `${adviceAirports.length} airports visited since tracking began. Larger dots mean more members have been there.` : "No member airport visits have been recorded yet. You can still search an airport and ask on Hangar Talk."}</p>}
          <FlyboardMap airports={adviceAirports} visitsOnly selectedAirport={selectedAirport} onAirportSelect={chooseAirport} />
        </TabsContent>
        <TabsContent value="chart" className="space-y-5">
          {member && <WelcomeMoment keyId={member.key_id} routes={welcomeRoutes} airports={mapAirports} />}
      <section aria-labelledby="flyboard-chart-heading" className="space-y-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 id="flyboard-chart-heading" className="flex items-center gap-2 text-lg font-semibold"><MapPinned className="h-5 w-5 text-secondary" /> {myFlightsOnly ? "Your flight chart" : "The chapter chart"}</h2>
          </div>

        </div>
        {airportsError && <p className="text-base text-destructive" role="alert">The fields could not be loaded. Please try again.</p>}
        {flightsError && <p className="text-base text-destructive" role="alert">Flights could not be loaded. Please try again.</p>}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={String(days)} onValueChange={(value) => setFilter("days", value)}>
          <TabsList aria-label="Flying period" className="grid h-auto w-full grid-cols-4 p-1 sm:w-auto sm:inline-flex">
            {FLIGHT_PERIODS.map((period) => <TabsTrigger key={period} value={String(period)} className="min-h-[44px] px-2 text-base shadow-none sm:px-4 data-[state=active]:shadow-none">{period} days</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div className="flex min-h-[44px] shrink-0 items-center gap-3">
          <Switch id="flyboard-my-flights" checked={myFlightsOnly} onCheckedChange={setMyFlightsOnly} />
          <Label htmlFor="flyboard-my-flights" className="flex min-h-[44px] cursor-pointer items-center text-base">My flights only</Label>
        </div>
        </div>
        <FlyboardMap airports={mapAirports} routes={displayedRoutes} selectedAirport={selectedAirport} onAirportSelect={chooseAirport} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-base text-muted-foreground">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-2"><span className="h-0.5 w-6 bg-accent" /> Your routes</span>
            {!myFlightsOnly && <span className="flex items-center gap-2"><span className="h-0.5 w-6 bg-secondary" /> Chapter routes</span>}
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full border border-muted-foreground" /> Open sky</span>
            {showExamples && exampleCount > 0 && <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-dashed border-muted-foreground" /> Example flights</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-base">
          <p className="text-muted-foreground" aria-live="polite">{realCount} {myFlightsOnly ? "of your recorded flights" : "recorded flights"} in the last {days} days{exampleCount > 0 ? ` · ${exampleCount} example flights ${showExamples ? "shown" : "hidden"}` : ""}</p>
          {exampleCount > 0 && <div className="flex min-h-[44px] items-center gap-3"><Label htmlFor="flyboard-examples" className="text-base">Show example flights</Label><Switch id="flyboard-examples" checked={showExamples} onCheckedChange={setShowExamples} /></div>}
        </div>
        {myFlightsOnly && realCount === 0 && !flightsError && <p className="text-base text-muted-foreground">You have no recorded flights on the chart in the last {days} days.</p>}
        {unavailablePaths > 0 && <p className="text-base text-muted-foreground">Recorded path unavailable for {unavailablePaths} {unavailablePaths === 1 ? "flight" : "flights"}.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 text-base text-muted-foreground">
          <p>{lastUpdate?.provider === "example" ? "Example data" : lastUpdate?.completed_at ? `Last updated ${new Date(lastUpdate.completed_at).toLocaleDateString()}` : "The chart is blank. The first flight draws the first line."}</p>
          <p>{isLoading ? "Loading fields…" : `${airports.length} Washington public-use fields`}</p>
        </div>
        {lastUpdate?.provider === "flyitaly" && <p className="text-base text-muted-foreground">Flight data: <a href="https://flyitalyadsb.com" target="_blank" rel="noreferrer" className="underline">FlyItalyADSB</a>, CC BY-SA 4.0</p>}
      </section>

          <Lately days={days} myFlightsOnly={myFlightsOnly} includeExamples={showExamples} />
          <ChapterJourney />
        </TabsContent>
        <TabsContent value="badges" className="space-y-5">
          <h2 className="text-2xl font-semibold">Badges &amp; jackets</h2>
          <p className="text-base text-muted-foreground">Explore the chapter's patches and the stories on each member's jacket.</p>
          {member && <ChapterPatchBanner keyId={member.key_id} />}
          <Jackets />
        </TabsContent>
        <TabsContent value="aircraft" className="space-y-5">
          <h2 className="text-2xl font-semibold">Aircraft &amp; logging</h2>
          <p className="text-base text-muted-foreground">Manage your aircraft, find and claim rental flights, or update flight data.</p>
          {member && <AircraftSettings keyId={member.key_id} />}
          {member && <FlightClaims keyId={member.key_id} />}
          <ProviderStatus />
        </TabsContent>
      </Tabs>
    </div>
  );
}
