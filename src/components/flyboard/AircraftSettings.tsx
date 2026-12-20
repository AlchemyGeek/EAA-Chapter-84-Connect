import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plane, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { parseCommaSeparatedUSRegistrations, usRegistrationToIcao24 } from "@/lib/flyboard/tailNumbers";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type TailRow = {
  id: string;
  relationship: "owned" | "rental";
  aircraft: { id: string; registration: string } | null;
};

export function AircraftSettings({ keyId, readOnly = false, compact = false }: { keyId: number; readOnly?: boolean; compact?: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const { data: tails = [], isLoading: tailsLoading, error: tailsError } = useQuery<TailRow[]>({
    queryKey: ["flyboard-tails", keyId],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from("flyboard_member_aircraft")
        .select("id,relationship,aircraft:flyboard_aircraft(id,registration)")
        .eq("key_id", keyId)
        .order("created_at");
      if (queryError) throw queryError;
      return (data ?? []) as unknown as TailRow[];
    },
  });
  const ownedTails = tails.filter((row) => row.relationship === "owned");
  const savedValue = ownedTails.flatMap((row) => row.aircraft ? [row.aircraft.registration] : []).join(", ");
  const hasChanges = draft !== null && draft !== savedValue;

  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["flyboard-settings", keyId],
    queryFn: async () => {
      const { data, error: queryError } = await supabase
        .from("flyboard_member_settings")
        .select("show_name")
        .eq("key_id", keyId)
        .maybeSingle();
      if (queryError) throw queryError;
      return data;
    },
  });

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["flyboard-tails", keyId] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-settings", keyId] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-visitors"] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-activity"] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-jackets"] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-patch-news"] }),
    queryClient.invalidateQueries({ queryKey: ["flyboard-welcome"] }),
  ]);

  const saveTails = useMutation({
    mutationFn: async () => {
      const registrations = parseCommaSeparatedUSRegistrations(draft ?? savedValue);
      const existing = new Set(ownedTails.flatMap((row) => row.aircraft ? [row.aircraft.registration] : []));
      const addedAircraft: string[] = [];
      for (const registration of registrations) {
        if (existing.has(registration)) continue;
        const { data: aircraftId, error: rpcError } = await supabase.rpc("flyboard_register_tail", {
          _registration: registration,
          _relationship: "owned",
          _icao24: usRegistrationToIcao24(registration),
        });
        if (rpcError) throw rpcError;
        if (aircraftId) addedAircraft.push(aircraftId);
      }
      for (const row of ownedTails) {
        const aircraft = row.aircraft;
        if (!aircraft || registrations.includes(aircraft.registration)) continue;
        const { error: rpcError } = await supabase.rpc("flyboard_unregister_tail", {
          _aircraft_id: aircraft.id,
          _relationship: "owned",
        });
        if (rpcError) throw rpcError;
      }
      return addedAircraft;
    },
    onSuccess: async (addedAircraft) => {
      await refresh();
      setDraft(null);
      setError("");
      setEditing(false);
      toast({ title: "Tail numbers saved" });
      if (addedAircraft.length) {
        void Promise.allSettled(addedAircraft.map((aircraftId) =>
          supabase.functions.invoke("flyboard-collect", { body: { aircraftId, days: 7 } })
        )).then((results) => {
          if (results.some((result) => result.status === "rejected" || result.value.error)) {
            toast({ title: "Tail numbers saved", description: "Some flight lookups are unavailable right now." });
          }
          queryClient.invalidateQueries({ queryKey: ["flyboard-routes"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-last-update"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-journey"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-activity"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-jackets"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-patch-news"] });
          queryClient.invalidateQueries({ queryKey: ["flyboard-welcome"] });
        });
      }
    },
    onError: (mutationError: Error) => {
      setError(mutationError.message);
      void refresh();
    },
  });

  const updateVisibility = useMutation({
    mutationFn: async (showName: boolean) => {
      const { error: upsertError } = await supabase
        .from("flyboard_member_settings")
        .upsert({ key_id: keyId, show_name: showName, updated_at: new Date().toISOString() }, { onConflict: "key_id" });
      if (upsertError) throw upsertError;
    },
    onSuccess: refresh,
    onError: (mutationError: Error) => setError(mutationError.message),
  });

  return (
    <div className={compact ? "w-full space-y-3 sm:max-w-lg" : "mt-4 space-y-3"}>
      <div>
        {(!compact || editing || savedValue) && <Label htmlFor="flyboard-tail" className="text-base text-muted-foreground">Tail numbers</Label>}
        {compact && !editing && !readOnly ? (
          tailsLoading ? <p className="flex min-h-[44px] items-center text-base text-muted-foreground">Loading tail numbers…</p> : savedValue ? (
            <div className="flex min-h-[44px] items-center gap-2">
              <p className="min-w-0 break-words font-mono text-base">{savedValue}</p>
              <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="Edit tail numbers" className="h-11 w-11 shrink-0" onClick={() => { setEditing(true); setDraft(savedValue); setError(""); }} disabled={!!tailsError}><Pencil className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent className="text-base shadow-none">Edit tail numbers</TooltipContent></Tooltip>
            </div>
          ) : (
            <Button variant="outline" className="min-h-[44px] text-base" onClick={() => { setEditing(true); setDraft(""); setError(""); }} disabled={!!tailsError}><Plane className="mr-2 h-4 w-4" />Add my tail number</Button>
          )
        ) : readOnly ? <p className="break-words font-mono text-base">{savedValue || "—"}</p> : (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Input
              id="flyboard-tail"
              value={draft ?? savedValue}
              onChange={(event) => { setDraft(event.target.value); setError(""); }}
              placeholder="N117ZS, N8437D"
              autoCapitalize="characters"
              autoFocus={compact && editing}
              className="min-w-0 flex-1 basis-48 font-mono text-base uppercase"
              disabled={tailsLoading || !!tailsError || saveTails.isPending}
              onKeyDown={(event) => { if (event.key === "Enter" && hasChanges && !saveTails.isPending) saveTails.mutate(); }}
            />
            {hasChanges && (
              <Button aria-label="Save tail numbers" onClick={() => saveTails.mutate()} disabled={tailsLoading || !!tailsError || saveTails.isPending} className="text-base">
                <Save className="mr-1.5 h-4 w-4" />{saveTails.isPending ? "Saving…" : "Save"}
              </Button>
            )}
            {compact && <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="Cancel editing tail numbers" className="h-11 w-11 shrink-0" disabled={saveTails.isPending} onClick={() => { setEditing(false); setDraft(null); setError(""); }}><X className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent className="text-base shadow-none">Cancel</TooltipContent></Tooltip>}
          </div>
        )}
      </div>
      {!compact && <div className="flex min-h-[44px] items-center justify-between gap-4">
        <Label htmlFor="flyboard-show-name" className="text-base">Show my name on Flyboard</Label>
        <Switch
          id="flyboard-show-name"
          checked={settings?.show_name ?? true}
          disabled={readOnly || settingsLoading || updateVisibility.isPending}
          onCheckedChange={(checked) => updateVisibility.mutate(checked)}
        />
      </div>}
      {(error || tailsError) && <p className="text-base text-destructive" role="alert">{error || "Your tail numbers could not be loaded. Please try again."}</p>}
    </div>
  );
}
