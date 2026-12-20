import { FlyboardSection } from "./FlyboardSection";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MapPin, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { FlyboardAirport } from "./types";
import { MemberJacketDialog } from "./MemberJacketDialog";

type FieldHistory = {
  member_count: number;
  first_visit: string | null;
  first_name: string | null;
  visitors: { key_id: number; name: string; registration: string | null; visits: number; last_visit: string; own: boolean; most_visits: boolean }[];
};

export function FieldVisitors({ airport, onClose }: { airport: FlyboardAirport; onClose: () => void }) {
  const [jacket, setJacket] = useState<{ key_id: number; name: string } | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-visitors", airport.ident],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_field_visitors", { _field: airport.ident });
      if (error) throw error;
      return data as unknown as FieldHistory;
    },
  });
  return <FlyboardSection label="Airport visitors" accent heading={<div>
    <p className="flex items-center gap-2 font-mono text-base font-semibold text-secondary"><MapPin className="h-5 w-5 shrink-0" />{airport.ident}</p>
    <h2 className="break-words text-xl font-semibold">{airport.name}</h2>
    </div>} actions={<Button variant="ghost" size="icon" onClick={onClose} aria-label="Close airport details" title="Close airport details" className="h-11 w-11"><X className="h-5 w-5" /></Button>}>
    <div aria-live="polite">
    {isLoading ? <p className="mt-2 text-base text-muted-foreground">Loading visitors…</p> : error ? <p role="alert" className="mt-2 text-base text-destructive">Visitors could not be loaded. Please try again.</p> : data && <>
      <p className="mt-2 text-base text-muted-foreground">{data.member_count} {data.member_count === 1 ? "member has" : "members have"} flown here.</p>
      {data.first_visit ? <p className="mt-1 text-base">First charted by {data.first_name || "a chapter member"}, {new Date(`${data.first_visit}T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}.</p> : <p className="mt-2 text-base text-muted-foreground">Nobody from the chapter has flown here yet. The first one in gets their name on this field for good.</p>}
      {data.visitors.some((visitor) => !visitor.own) && <p className="mt-3 text-base text-muted-foreground">Planning to fly here? These members have been, in their own plane or a rental. Reach out with questions about the field or the route, or catch them at the next meeting.</p>}
      <ul className="mt-3 divide-y-[0.5px] divide-border">
        {data.visitors.map((visitor) => <li key={visitor.key_id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <Button variant="link" onClick={() => setJacket({ key_id: visitor.key_id, name: visitor.name })} aria-label={`Show ${visitor.name}'s jacket`} className="h-auto min-h-[44px] justify-start whitespace-normal break-words p-0 text-left text-base font-semibold text-foreground">{visitor.name}{visitor.own ? " (you)" : ""}</Button>
            <p className="text-base text-muted-foreground">{visitor.registration && <span className="font-mono">{visitor.registration} · </span>}{visitor.visits} {visitor.visits === 1 ? "visit" : "visits"} · Last here {new Date(`${visitor.last_visit}T12:00:00`).toLocaleDateString()}</p>
            {visitor.most_visits && <p className="text-base text-secondary">Goes most often</p>}
          </div>
          {!visitor.own && <Button asChild variant="outline" className="min-h-[44px] shrink-0 text-base"><Link to={`/directory/${visitor.key_id}`}><ExternalLink className="mr-2 h-4 w-4" />Open in Directory</Link></Button>}
        </li>)}
      </ul>
      {data.first_visit && !data.visitors.length && <p className="mt-3 text-base text-muted-foreground">Visitors to this field have kept their names private.</p>}
    </>}
    </div>
    <MemberJacketDialog member={jacket} onClose={() => setJacket(null)} />
  </FlyboardSection>;
}