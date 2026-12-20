import { FlyboardSection } from "./FlyboardSection";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock3, MapPin, Plane, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Moment = { kind: "crossed_paths" | "new_ink" | "back_in_air" | "farthest"; date: string; field: string | null; field_name: string | null; names: string[]; distance_nm: number | null };
type Activity = { days: number; include_examples: boolean; flights: number; hours: number; fields: number; members: number; moments: Moment[] };
const titles = { crossed_paths: "Crossed paths", new_ink: "New ink", back_in_air: "Back in the air", farthest: "Farthest from home" };

function momentText(moment: Moment) {
  const field = moment.field_name ? `${moment.field_name} (${moment.field})` : moment.field || "an unknown field";
  if (moment.kind === "crossed_paths") return `${moment.names.join(" and ")} reached ${field} on the same day.`;
  if (moment.kind === "new_ink") return `${moment.names.length ? moment.names[0] : "The chapter"} put ${field} on the chart for the first time.`;
  if (moment.kind === "back_in_air") return `${moment.names[0]} flew again after at least 60 days between recorded flights.`;
  return `${field} is ${Math.round(Number(moment.distance_nm)).toLocaleString()} nm from Harvey Field.`;
}

export function Lately({ includeExamples }: { includeExamples: boolean }) {
  const [days, setDays] = useState(30);
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-activity", days, includeExamples],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_activity", { _days: days, _include_examples: includeExamples });
      if (error) throw error;
      return data as unknown as Activity;
    },
  });
  const metrics = data ? [
    { label: "Flights", value: data.flights.toLocaleString(), icon: Plane },
    { label: "Hours aloft", value: Number(data.hours).toLocaleString(undefined, { maximumFractionDigits: 1 }), icon: Clock3 },
    { label: "Fields visited", value: data.fields.toLocaleString(), icon: MapPin },
    { label: "Members who flew", value: data.members.toLocaleString(), icon: Users },
  ] : [];
  return <FlyboardSection label="Lately" heading={<h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 className="h-5 w-5 shrink-0 text-secondary" />Lately</h2>} actions={
      <Tabs value={String(days)} onValueChange={(value) => setDays(Number(value))}>
        <TabsList aria-label="Recent flying period" className="h-auto p-1">{[30, 60, 90].map((period) => <TabsTrigger key={period} value={String(period)} className="min-h-[44px] px-3 text-base shadow-none data-[state=active]:shadow-none">{period} days</TabsTrigger>)}</TabsList>
      </Tabs>
    }>
    {includeExamples && <p className="text-base text-muted-foreground">Includes example flights.</p>}
    {isLoading ? <p className="text-base text-muted-foreground">Loading recent flying…</p> : error ? <p role="alert" className="text-base text-destructive">Recent flying could not be loaded. Please try again.</p> : data && <div aria-live="polite" className="space-y-4">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="min-w-0"><dt className="flex min-h-12 items-start gap-2 text-base text-muted-foreground sm:min-h-6"><Icon className="mt-1 h-4 w-4 shrink-0 text-secondary" /><span className="min-w-0 break-words">{label}</span></dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      {data.flights === 0 ? <p className="text-base text-muted-foreground">No recorded flights in the last {days} days.</p> : data.moments.length > 0 && <ul className="grid gap-4 border-t-[0.5px] pt-4 sm:grid-cols-3">{data.moments.map((moment) => <li key={moment.kind} className="min-w-0 space-y-1"><h3 className="text-base font-semibold text-secondary">{titles[moment.kind]}</h3><p className="break-words text-base">{momentText(moment)}</p><p className="text-base text-muted-foreground">{new Date(`${moment.date}T12:00:00`).toLocaleDateString()}</p></li>)}</ul>}
    </div>}
  </FlyboardSection>;
}