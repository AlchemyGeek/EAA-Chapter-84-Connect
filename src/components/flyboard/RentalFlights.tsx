import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { recentRentalFlights, RENTAL_FLIGHTS_PAGE_SIZE, rentalFlightLabel, splitRentalFlights, type RentalFlight } from "@/lib/flyboard/rentalFlights";

/** Every reader a removed flight can change. */
export const RENTAL_FLIGHT_QUERIES = ["flyboard-rental-flights", "flyboard-shared", "flyboard-routes", "flyboard-visitors", "flyboard-journey", "flyboard-activity", "flyboard-jackets", "flyboard-welcome", "flyboard-patch-news"];

function Row({ flight, disabled, onRemove }: { flight: RentalFlight; disabled: boolean; onRemove: () => void }) {
  const label = rentalFlightLabel(flight);
  return <li className="flex flex-col gap-3 border-b-[0.5px] py-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0 space-y-1 text-base">
      <p className="font-medium">{flight.registration && <><span className="font-mono">{flight.registration}</span> · </>}{flight.departure_field || "Unknown field"} → {flight.arrival_field || "Unknown field"}</p>
      <p className="text-muted-foreground">{label.when} · {Math.round(flight.duration_seconds / 60)} min · {Number(flight.distance_nm).toFixed(1)} nm</p>
      {!flight.own && <p className="text-muted-foreground">Added by {label.who}</p>}
      {flight.example && <p className="text-muted-foreground">Example flight</p>}
    </div>
    <Button variant="outline" disabled={disabled} onClick={onRemove} aria-label={`Remove flight ${label.short}`} className="min-h-[44px] shrink-0 text-base"><Trash2 className="mr-2 h-4 w-4" />Remove</Button>
  </li>;
}

export function RentalFlights() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(RENTAL_FLIGHTS_PAGE_SIZE);
  const [confirming, setConfirming] = useState<RentalFlight | null>(null);
  const [error, setError] = useState("");
  const { data = [], error: loadError } = useQuery({
    queryKey: ["flyboard-rental-flights"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_rental_flights");
      if (error) throw error;
      return (data ?? []) as RentalFlight[];
    },
  });
  const remove = useMutation({
    mutationFn: async (flight: RentalFlight) => {
      const { error } = await supabase.rpc("flyboard_remove_rental_flight", { _flight_id: flight.id });
      if (error) throw error;
    },
    onSuccess: async () => {
      setError("");
      await Promise.all(RENTAL_FLIGHT_QUERIES.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast({ title: "Rental flight removed" });
    },
    onError: (error: Error) => setError(error.message),
    onSettled: () => setConfirming(null),
  });
  if (loadError) return <p role="alert" className="text-base text-destructive">Rental flights could not be loaded.</p>;
  if (!data.length) return null;
  const { mine, others } = splitRentalFlights(recentRentalFlights(data, visibleCount));
  const label = confirming ? rentalFlightLabel(confirming) : null;
  return <section aria-label="Rental flights" className="space-y-2">
    <Button variant="ghost" aria-expanded={open} aria-controls="flyboard-rental-flights" onClick={() => { setOpen((value) => !value); setVisibleCount(RENTAL_FLIGHTS_PAGE_SIZE); }} className="min-h-[44px] px-2 text-base">
      <ChevronDown className={`mr-2 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />Rental flights ({data.length})
    </Button>
    {error && <p role="alert" className="text-base text-destructive">{error}</p>}
    {open && <div id="flyboard-rental-flights" className="space-y-4 border-y-[0.5px] py-3">
      <p className="text-base text-muted-foreground">Added the wrong plane or time? Remove the flight here, then add the right one.</p>
      {mine.length > 0 && <div><h3 className="text-lg font-semibold">Your rental flights</h3><ul>{mine.map((flight) => <Row key={flight.id} flight={flight} disabled={remove.isPending} onRemove={() => setConfirming(flight)} />)}</ul></div>}
      {others.length > 0 && <div><h3 className="text-lg font-semibold">Other members’ rental flights</h3><p className="text-base text-muted-foreground">Officers can remove a flight a member added by mistake.</p><ul>{others.map((flight) => <Row key={flight.id} flight={flight} disabled={remove.isPending} onRemove={() => setConfirming(flight)} />)}</ul></div>}
      {visibleCount < data.length && <Button variant="outline" onClick={() => setVisibleCount((count) => count + RENTAL_FLIGHTS_PAGE_SIZE)} className="min-h-[44px] text-base"><ChevronDown className="mr-2 h-4 w-4" />Show more</Button>}
    </div>}
    <AlertDialog open={!!confirming} onOpenChange={(value) => { if (!value && !remove.isPending) setConfirming(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl">Remove this rental flight?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            {label?.short}{confirming && !confirming.own ? `, added by ${label?.who}` : ""}. It comes off the map, Chapter miles and {confirming?.own ? "your" : "the member’s"} history, along with any patches only this flight earned.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending} className="min-h-[44px] text-base">Keep flight</AlertDialogCancel>
          <AlertDialogAction disabled={remove.isPending} onClick={(event) => { event.preventDefault(); if (confirming) remove.mutate(confirming); }} className="min-h-[44px] text-base">{remove.isPending ? "Removing…" : "Remove flight"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
