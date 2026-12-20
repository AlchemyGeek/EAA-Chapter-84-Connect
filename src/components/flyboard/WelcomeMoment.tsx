import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { welcomeProgress, type FlyboardPatch } from "@/lib/flyboard/patches";
import { FlyboardMap } from "./FlyboardMap";
import { Patch } from "./Patch";
import type { FlyboardAirport, FlyboardRoute } from "./types";

type Welcome = { pending: boolean; flights?: number; miles?: number; patches?: FlyboardPatch[] };

export function WelcomeMoment({ keyId, routes, airports }: { keyId: number; routes: FlyboardRoute[]; airports: FlyboardAirport[] }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const { data } = useQuery({
    queryKey: ["flyboard-welcome", keyId],
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_welcome");
      if (error) throw error;
      return data as unknown as Welcome;
    },
  });
  const done = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("flyboard_welcome_done");
      if (error) throw error;
    },
    onSettled: () => queryClient.setQueryData(["flyboard-welcome", keyId], { pending: false }),
  });
  const pending = !!data?.pending;
  const patches = data?.patches ?? [];
  const total = routes.length + patches.length + 1;

  useEffect(() => {
    if (!pending) { setStep(0); return; }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setStep(total); return; }
    const timer = window.setInterval(() => setStep((current) => (current >= total ? current : current + 1)), 700);
    return () => window.clearInterval(timer);
  }, [pending, total]);

  if (!pending) return null;
  const shown = welcomeProgress(step, routes.length, patches.length);
  const miles = Math.round(Number(data?.miles ?? 0)).toLocaleString();
  return <Dialog open onOpenChange={(open) => { if (!open) done.mutate(); }}>
    <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-4 overflow-y-auto rounded-none p-4 shadow-none sm:rounded-none sm:p-6">
      <DialogHeader>
        <DialogTitle className="text-2xl">Welcome to Flyboard</DialogTitle>
        <DialogDescription className="text-base">
          {routes.length ? "Your flights from the last 30 days, drawn onto the chapter chart." : "No flights in the last 30 days. Your next one will draw itself here."}
        </DialogDescription>
      </DialogHeader>
      <FlyboardMap airports={airports} routes={routes.slice(0, shown.flights)} onAirportSelect={() => undefined} />
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Your jacket</h3>
        <ul aria-label="Patches you earned" className="grid min-h-[140px] grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {patches.slice(0, shown.patches).map((patch) => <Patch key={patch.id} patch={patch} interactive={false} className="flyboard-patch-drop" />)}
        </ul>
      </div>
      {shown.closing && <div className="flex flex-col items-start gap-3 border-t-[0.5px] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg font-semibold">You added {miles} nm to the chapter's journey.</p>
        <Button onClick={() => done.mutate()} disabled={done.isPending} className="min-h-[44px] text-base">See the chart</Button>
      </div>}
    </DialogContent>
  </Dialog>;
}
