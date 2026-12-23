import { FlyboardSection } from "./FlyboardSection";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock3, MapPin, Plane, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PatchEmblem } from "./PatchEmblem";

type Moment = { kind: "crossed_paths" | "new_ink" | "back_in_air" | "farthest"; date: string; field: string | null; field_name: string | null; names: string[]; distance_nm: number | null };
type Totals = { flights: number; hours: number; fields: number; members: number };
type Activity = { all_time: Totals; days: number; include_examples: boolean; flights: number; hours: number; fields: number; members: number; moments: Moment[] };
const titles = { crossed_paths: "Crossed paths", new_ink: "New ink", back_in_air: "Back in the air", farthest: "Farthest from home" };
const momentEmblems = {
  crossed_paths: { emblem: "handshake", color: "berry", tier: 1 },
  new_ink: { emblem: "pen", color: "forest", tier: 1 },
  back_in_air: { emblem: "sunrise", color: "sunset", tier: 1 },
  farthest: { emblem: "compass", color: "sky", tier: 1 },
};

function MomentBadge({ moment }: { moment: Moment }) {
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen}>
    <TooltipTrigger asChild>
      <button type="button" aria-label={titles[moment.kind]} onClick={() => setOpen((value) => !value)} className="flex h-20 w-20 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        <PatchEmblem patch={momentEmblems[moment.kind]} />
      </button>
    </TooltipTrigger>
    <TooltipContent side="top" align="start" className="max-w-[min(22rem,calc(100vw-2rem))] space-y-1 whitespace-normal p-3 text-base shadow-none">
      <p className="font-semibold">{titles[moment.kind]}</p>
      <p>{momentText(moment)}</p>
      <p className="text-muted-foreground">{new Date(`${moment.date}T12:00:00`).toLocaleDateString()}</p>
    </TooltipContent>
  </Tooltip>;
}

function momentText(moment: Moment) {
  const field = moment.field_name ? `${moment.field_name} (${moment.field})` : moment.field || "an unknown field";
  if (moment.kind === "crossed_paths") return `${moment.names.join(" and ")} reached ${field} on the same day.`;
  if (moment.kind === "new_ink") return `${moment.names.length ? moment.names[0] : "The chapter"} put ${field} on the chart for the first time.`;
  if (moment.kind === "back_in_air") return `${moment.names[0]} flew again after at least 60 days between recorded flights.`;
  return `${field} is ${Math.round(Number(moment.distance_nm)).toLocaleString()} nm from Harvey Field.`;
}

export function Lately({ days, myFlightsOnly, includeExamples }: { days: number; myFlightsOnly: boolean; includeExamples: boolean }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-activity", days, includeExamples, myFlightsOnly],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_activity_summary", { _days: days, _include_examples: includeExamples, _my_flights_only: myFlightsOnly });
      if (error) throw error;
      return data as unknown as Activity;
    },
  });
  const metrics = data ? [
    { total: data.all_time.flights.toLocaleString(), label: "Flights", value: data.flights.toLocaleString(), icon: Plane },
    { total: Number(data.all_time.hours).toLocaleString(undefined, { maximumFractionDigits: 1 }), label: "Hours aloft", value: Number(data.hours).toLocaleString(undefined, { maximumFractionDigits: 1 }), icon: Clock3 },
    { total: data.all_time.fields.toLocaleString(), label: "Fields visited", value: data.fields.toLocaleString(), icon: MapPin },
    { total: data.all_time.members.toLocaleString(), label: "Members who flew", value: data.members.toLocaleString(), icon: Users },
  ] : [];
  return <FlyboardSection label="Lately" heading={<h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 className="h-5 w-5 shrink-0 text-secondary" />Lately</h2>}>
    <p className="text-base text-muted-foreground">{myFlightsOnly ? "Your flying" : "Chapter flying"} · Last {days} days</p>
    <p className="text-base text-muted-foreground">All time: since we started tracking, including history no longer drawn on the map.</p>
    {includeExamples && <p className="text-base text-muted-foreground">Selected-period stats include example flights; all-time totals count real flights only.</p>}
    {isLoading ? <p className="text-base text-muted-foreground">Loading recent flying…</p> : error ? <p role="alert" className="text-base text-destructive">Recent flying could not be loaded. Please try again.</p> : data && <div aria-live="polite" className="space-y-4">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">{metrics.filter((metric) => !myFlightsOnly || metric.label !== "Members who flew").map(({ label, value, total, icon: Icon }) => <div key={label} className="min-w-0"><dt className="flex min-h-12 items-start gap-2 text-base text-muted-foreground sm:min-h-6"><Icon className="mt-1 h-4 w-4 shrink-0 text-secondary" /><span className="min-w-0 break-words">{label}</span></dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd><dd className="mt-1 text-base text-muted-foreground tabular-nums">{total} all time</dd></div>)}</dl>
      {data.flights === 0 ? <p className="text-base text-muted-foreground">No recorded flights in the last {days} days.</p> : data.moments.length > 0 && <ul aria-label="Recent flying highlights" className="flex flex-wrap gap-3 border-t-[0.5px] pt-4">{data.moments.map((moment) => <li key={moment.kind}><MomentBadge moment={moment} /></li>)}</ul>}
    </div>}
  </FlyboardSection>;
}