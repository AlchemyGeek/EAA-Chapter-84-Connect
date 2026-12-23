import { FlyboardSection } from "./FlyboardSection";
import { useQuery } from "@tanstack/react-query";
import { Check, Globe2, Plane } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { annualJourneyPosition, type JourneyStop } from "@/lib/flyboard/journey";

type JourneyData = { year: number; distance_nm: number; stops: JourneyStop[] };
const miles = (value: number) => Math.round(value).toLocaleString();

export function ChapterJourney() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-journey"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_journey");
      if (error) throw error;
      return data as unknown as JourneyData;
    },
  });
  const journey = data ? annualJourneyPosition(data.stops, Number(data.distance_nm)) : null;
  return <FlyboardSection label="Chapter miles" heading={
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Globe2 className="h-5 w-5 shrink-0 text-secondary" />{data ? `${data.year} Chapter miles` : "Chapter miles"}{journey ? journey.finished ? ": world route complete" : `: next stop, ${journey.to.name}` : ""}</h2>
    } actions={journey && <p className="text-base font-medium text-secondary">{miles(journey.total)} nm together in {data.year}</p>}>
    {isLoading ? <p className="text-base text-muted-foreground">Loading chapter miles…</p> : error ? <p role="alert" className="text-base text-destructive">Chapter miles could not be loaded. Please try again.</p> : journey ? <>
      <p className="max-w-3xl text-base text-muted-foreground">Recorded chapter miles from January 1 through December 31 count toward the {data.year} Distance Badge. We start fresh at Harvey Field each January 1; earlier years’ badges stay on the chapter jacket.</p>
      {data.year === 2027 && new Date().getFullYear() < 2027 && <p className="text-base font-medium text-secondary">Our first yearly journey starts January 1, 2027. Earlier flights stay in your flight history.</p>}
      <div className="grid grid-cols-2 gap-4 text-base">
        <div className="min-w-0"><p className="break-words font-semibold">{journey.from.name}</p><p className="text-muted-foreground">{miles(journey.flown)} nm on this leg</p></div>
        <div className="min-w-0 text-right"><p className="break-words font-semibold">{journey.to.name}</p><p className="text-muted-foreground">{miles(journey.toGo)} nm to go</p></div>
      </div>
      <div role="progressbar" aria-label={`Chapter journey from ${journey.from.name} to ${journey.to.name}`} aria-valuemin={0} aria-valuemax={Math.round(journey.distance)} aria-valuenow={Math.round(journey.flown)} aria-valuetext={`${miles(journey.flown)} of ${miles(journey.distance)} nautical miles`}>
        <svg viewBox="0 0 640 72" aria-hidden="true" className="block h-16 w-full">
          <line x1="24" y1="36" x2="616" y2="36" className="stroke-border" strokeWidth="2" strokeDasharray="5 6" />
          <line x1="24" y1="36" x2={24 + journey.fraction * 592} y2="36" className="stroke-accent" strokeWidth="3" />
          <circle cx="24" cy="36" r="5" className="fill-secondary" />
          <circle cx="616" cy="36" r="5" className="fill-background stroke-secondary" strokeWidth="2" />
          <g transform={`translate(${24 + journey.fraction * 592 - 16} 20) rotate(45 16 16)`}>
            <circle cx="16" cy="16" r="20" className="fill-background" />
            <Plane width="32" height="32" className="stroke-accent" />
          </g>
        </svg>
      </div>
      {journey.completed.length > 0 && <ul aria-label="Completed journey stops" className="flex flex-wrap gap-x-5 gap-y-2 text-base text-muted-foreground">{journey.completed.map((stop) => <li key={stop.position} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-secondary" />{stop.name}</li>)}</ul>}
    </> : <p className="text-base text-muted-foreground">The chapter journey has not been set yet.</p>}
  </FlyboardSection>;
}