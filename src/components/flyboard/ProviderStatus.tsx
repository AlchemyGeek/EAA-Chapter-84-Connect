import { FlyboardSection } from "./FlyboardSection";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type ProviderReadiness = {
  flyitaly: { configured: boolean; historyDays: number; accessible: boolean | null; httpStatus: number | null };
  opensky: { enabled: boolean; reason: string };
  error?: string;
};

type FlyboardLastUpdate = {
  provider: string;
  completed_at: string | null;
};

export function ProviderStatus({ lastUpdate }: { lastUpdate?: FlyboardLastUpdate | null }) {
  const queryClient = useQueryClient();
  const { data, error, isFetching, refetch } = useQuery<ProviderReadiness>({
    queryKey: ["flyboard-provider-readiness"],
    enabled: false,
    retry: false,
    queryFn: async () => {
      const { data: result, error: requestError } = await supabase.functions.invoke("flyboard-provider-status", { body: { action: "probe" } });
      if (requestError) throw requestError;
      return result as ProviderReadiness;
    },
  });

  const formattedLastUpdate = lastUpdate?.completed_at
    ? new Date(lastUpdate.completed_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : null;

  const collect = useMutation({
    mutationFn: async () => {
      const { data: result, error: requestError } = await supabase.functions.invoke("flyboard-collect", { body: { days: 7 } });
      if (requestError) {
        const response = (requestError as { context?: Response }).context;
        const body = response instanceof Response ? await response.clone().json().catch(() => null) : null;
        throw new Error(body?.error ?? "Flight update could not complete");
      }
      return result as { added: number; checked: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flyboard-routes"] });
      queryClient.invalidateQueries({ queryKey: ["flyboard-last-update"] });
      queryClient.invalidateQueries({ queryKey: ["flyboard-journey"] });
      queryClient.invalidateQueries({ queryKey: ["flyboard-activity"] });
      queryClient.invalidateQueries({ queryKey: ["flyboard-jackets"] });
      queryClient.invalidateQueries({ queryKey: ["flyboard-patch-news"] });
    },
  });

  return (
    <FlyboardSection label="Officer maintenance" heading={<h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="h-5 w-5 shrink-0 text-muted-foreground" />Officer maintenance</h2>} actions={
        <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="text-base" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {isFetching ? "Checking…" : "Check connection"}
        </Button>
        <Button variant="outline" className="text-base" disabled={collect.isPending} onClick={() => collect.mutate()}>
          <RefreshCw className={`mr-2 h-4 w-4 ${collect.isPending ? "animate-spin" : ""}`} />
          {collect.isPending ? "Updating…" : "Update flights"}
        </Button>
        </div>
      }>
      <p className="text-base text-muted-foreground" aria-live="polite">
        <span className="font-semibold text-foreground">Last data update:</span>{" "}
        {formattedLastUpdate && lastUpdate?.completed_at ? (
          <time dateTime={lastUpdate.completed_at}>{formattedLastUpdate}</time>
        ) : lastUpdate === undefined ? (
          "Loading last data update…"
        ) : (
          "No completed flight data update yet."
        )}
        {lastUpdate?.provider === "example" ? " · Example data" : ""}
      </p>
      <h3 className="text-base font-semibold">Flight sources</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex gap-3">
          <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-secondary" />
          <div>
            <p className="font-semibold">FlyItalyADSB Free</p>
            <p className="text-base text-muted-foreground" aria-live="polite">
              {data ? !data.flyitaly.configured ? "API key needed" : data.flyitaly.accessible ? "Connected · 7-day initial history" : `Connection unavailable${data.flyitaly.httpStatus ? ` (${data.flyitaly.httpStatus})` : ""}` : "7-day initial history"}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
          <div><p className="font-semibold">OpenSky</p><p className="text-base text-muted-foreground">Awaiting written permission</p></div>
        </div>
      </div>
      {error && <p className="mt-2 text-base text-destructive" role="alert">The connection could not be checked.</p>}
      {collect.error && <p className="mt-2 text-base text-destructive" role="alert">{collect.error.message}</p>}
      {collect.data && <p className="mt-2 text-base text-muted-foreground" role="status">{collect.data.added} flights added · {collect.data.checked} aircraft checked</p>}
    </FlyboardSection>
  );
}