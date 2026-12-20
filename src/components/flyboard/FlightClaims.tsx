import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plane, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { RENTAL_FLIGHT_QUERIES, RentalFlights } from "./RentalFlights";
import { chapterDate, claimDateError, closestFlights, type ClaimFlight } from "@/lib/flyboard/claimFlights";
import { isValidUSRegistration, normalizeUSRegistration, usRegistrationToIcao24 } from "@/lib/flyboard/tailNumbers";

function FlightRow({ flight, pending, onClaim, onDismiss }: { flight: ClaimFlight; pending: boolean; onClaim: () => void; onDismiss?: () => void }) {
  return <li className="flex flex-col gap-3 border-b-[0.5px] py-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0 space-y-1 text-base">
      <p className="font-medium"><span className="font-mono">{flight.registration}</span> · {flight.departure_field || "Unknown field"} → {flight.arrival_field || "Unknown field"}</p>
      <p className="text-muted-foreground">{new Date(flight.departure_time).toLocaleDateString(undefined, { timeZone: "America/Los_Angeles" })} · {new Date(flight.departure_time).toLocaleTimeString(undefined, { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" })} Pacific · {Math.round(flight.duration_seconds / 60)} min · {Number(flight.distance_nm).toFixed(1)} nm</p>
      {flight.example && <p className="text-muted-foreground">Example flight</p>}
    </div>
    <div className="flex shrink-0 gap-2">
      {flight.taken ? <p className="flex min-h-[44px] items-center text-base text-muted-foreground">Taken</p> : <Button disabled={pending} onClick={onClaim} className="min-h-[44px] text-base"><Check className="mr-2 h-4 w-4" />This was me</Button>}
      {onDismiss && <Button variant="outline" disabled={pending} onClick={onDismiss} className="min-h-[44px] text-base"><X className="mr-2 h-4 w-4" />Not me</Button>}
    </div>
  </li>;
}

export function FlightClaims({ keyId }: { keyId: number }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tail, setTail] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [matches, setMatches] = useState<ClaimFlight[] | null>(null);
  const [error, setError] = useState("");
  const [coverageWarning, setCoverageWarning] = useState("");
  const { data: shared = [], error: sharedError } = useQuery({
    queryKey: ["flyboard-shared", keyId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_shared_flights");
      if (error) throw error;
      return data as ClaimFlight[];
    },
  });
  const { data: rentals = [] } = useQuery({
    queryKey: ["flyboard-rentals", keyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("flyboard_member_aircraft").select("aircraft_id, aircraft:flyboard_aircraft(registration)").eq("key_id", keyId).eq("relationship", "rental");
      if (error) throw error;
      return data?.flatMap((row) => row.aircraft ? [{ id: row.aircraft_id, registration: row.aircraft.registration }] : []) ?? [];
    },
  });
  const refresh = () => Promise.all(RENTAL_FLIGHT_QUERIES.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const claim = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("flyboard_claim_flight", { _flight_id: id });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); setOpen(false); setMatches(null); setError(""); toast({ title: "Flight added to your history" }); },
    onError: async (error: Error) => { setError(error.message); await refresh(); if (error.message.includes("already taken")) setMatches((rows) => rows?.map((row) => row.id === claim.variables ? { ...row, taken: true } : row) ?? null); },
  });
  const dismiss = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("flyboard_dismiss_flight", { _flight_id: id }); if (error) throw error; },
    onSuccess: refresh,
    onError: (error: Error) => setError(error.message),
  });
  const lookup = useMutation({
    mutationFn: async () => {
      setError(""); setCoverageWarning(""); setMatches(null);
      const dateError = claimDateError(date);
      if (dateError) throw new Error(dateError);
      const registration = normalizeUSRegistration(tail);
      if (!isValidUSRegistration(registration)) throw new Error("That doesn’t look like a US registration.");
      const { data: aircraftId, error: registerError } = await supabase.rpc("flyboard_register_tail", { _registration: registration, _relationship: "rental", _icao24: usRegistrationToIcao24(registration) });
      if (registerError) throw registerError;
      if (!aircraftId) throw new Error("The aircraft could not be saved.");
      setTail(registration);
      await queryClient.invalidateQueries({ queryKey: ["flyboard-rentals", keyId] });
      const age = (Date.parse(chapterDate()) - Date.parse(date)) / 86400000;
      if (age <= 7) {
        const { data, error } = await supabase.functions.invoke("flyboard-collect", { body: { aircraftId, days: 7 } });
        if (error || data?.error) setCoverageWarning("The latest flight lookup is unavailable. Showing flights already collected.");
        await refresh();
      }
      const { data, error } = await supabase.rpc("flyboard_matching_flights", { _aircraft_id: aircraftId, _date: date });
      if (error) throw error;
      return data as ClaimFlight[];
    },
    onSuccess: setMatches,
    onError: (error: Error) => setError(error.message),
  });
  const removeRental = useMutation({
    mutationFn: async (rental: { id: string; registration: string }) => {
      const { error } = await supabase.rpc("flyboard_unregister_tail", { _aircraft_id: rental.id, _relationship: "rental" });
      if (error) throw error;
      return rental;
    },
    onSuccess: async (rental) => {
      await queryClient.invalidateQueries({ queryKey: ["flyboard-rentals", keyId] });
      if (tail === rental.registration) { setTail(""); setMatches(null); }
      setError("");
      toast({ title: `${rental.registration} removed from your rental planes` });
    },
    onError: (error: Error) => setError(error.message),
  });
  const pending = claim.isPending || dismiss.isPending || removeRental.isPending;
  return <div className="space-y-3">
    <Button variant="outline" onClick={() => { setOpen(true); setError(""); setMatches(null); }} className="min-h-[44px] text-base"><Plane className="mr-2 h-4 w-4" />Add a rental flight</Button>
    <RentalFlights />
    {sharedError && <p role="alert" className="text-base text-destructive">Shared-aircraft flights could not be loaded.</p>}
    {shared.length > 0 && <section aria-label="Shared-aircraft flights" className="border-y-[0.5px] py-3"><h2 className="text-lg font-semibold">Was this you?</h2><ul>{shared.map((flight) => <FlightRow key={flight.id} flight={flight} pending={pending} onClaim={() => claim.mutate(flight.id)} onDismiss={() => dismiss.mutate(flight.id)} />)}</ul></section>}
    {!open && error && <p role="alert" className="text-base text-destructive">{error}</p>}
    <Dialog open={open} onOpenChange={(value) => { if (!lookup.isPending && !pending) setOpen(value); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle className="text-xl">Add a rental flight</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); lookup.mutate(); }}>
          {!!rentals.length && <div className="flex flex-wrap gap-2">{rentals.map((rental) => <div key={rental.id} className="flex">
            <Button type="button" disabled={lookup.isPending || pending} variant={tail === rental.registration ? "secondary" : "outline"} onClick={() => { setTail(rental.registration); setMatches(null); }} className="min-h-[44px] rounded-r-none font-mono text-base">{rental.registration}</Button>
            <Button type="button" disabled={lookup.isPending || pending} variant={tail === rental.registration ? "secondary" : "outline"} onClick={() => removeRental.mutate(rental)} aria-label={`Remove ${rental.registration}`} title={`Remove ${rental.registration}`} className="min-h-[44px] min-w-[44px] rounded-l-none border-l-0 px-0"><X className="h-4 w-4" /></Button>
          </div>)}</div>}
          <div className="space-y-1"><Label htmlFor="rental-tail" className="text-base">Which plane?</Label><Input id="rental-tail" value={tail} onChange={(event) => { setTail(event.target.value); setMatches(null); }} placeholder="N117ZS" className="font-mono text-base uppercase" required disabled={lookup.isPending || pending} /></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="rental-date" className="text-base">Date</Label><Input type="date" id="rental-date" value={date} onChange={(event) => { setDate(event.target.value); setMatches(null); }} className="text-base" required disabled={lookup.isPending || pending} /></div>
            <div className="space-y-1"><Label htmlFor="rental-time" className="text-base">Roughly when (Pacific)</Label><Input type="time" id="rental-time" value={time} onChange={(event) => setTime(event.target.value)} className="text-base" required disabled={lookup.isPending || pending} /></div>
          </div>
          <Button type="submit" disabled={lookup.isPending || pending} className="min-h-[44px] text-base"><Search className="mr-2 h-4 w-4" />{lookup.isPending ? "Finding flights…" : "Find flights"}</Button>
        </form>
        {error && <p role="alert" className="text-base text-destructive">{error}</p>}
        {coverageWarning && <p role="status" className="text-base text-muted-foreground">{coverageWarning}</p>}
        {matches && <section aria-label="Matching flights" aria-live="polite"><h3 className="text-lg font-semibold">Matching flights</h3>{matches.length ? <ul>{closestFlights(matches, time).map((flight) => <FlightRow key={flight.id} flight={flight} pending={pending || lookup.isPending} onClaim={() => claim.mutate(flight.id)} />)}</ul> : <p className="mt-2 text-base text-muted-foreground">We couldn’t find a flight for that plane on that day. Coverage has gaps, especially low in the mountains.</p>}</section>}
      </DialogContent>
    </Dialog>
  </div>;
}