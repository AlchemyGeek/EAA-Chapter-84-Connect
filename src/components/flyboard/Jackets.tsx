import { FlyboardSection } from "./FlyboardSection";
import { useQuery } from "@tanstack/react-query";
import { Shirt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { FlyboardPatch } from "@/lib/flyboard/patches";
import { Patch } from "./Patch";

type JacketData = { mine: FlyboardPatch[]; chapter: FlyboardPatch[] };
const GRID = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5";

/** Of the journey stops still ahead, only the next one is outlined; the rest appear as the chapter gets there. */
function nextStopOnly(patches: FlyboardPatch[]) {
  const next = patches.find((patch) => patch.tier < 1 && patch.id.startsWith("journey-leg-"));
  return patches.filter((patch) => patch.tier > 0 || !patch.id.startsWith("journey-leg-") || patch === next);
}

function Jacket({ title, note, patches, empty }: { title: string; note: string; patches: FlyboardPatch[]; empty: string }) {
  const earned = patches.filter((patch) => patch.tier > 0);
  const id = `flyboard-jacket-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return <div className="space-y-3">
    <div>
      <h3 id={id} className="text-lg font-semibold">{title}</h3>
      <p className="text-base text-muted-foreground">{earned.length ? note : empty}</p>
    </div>
    <ul aria-labelledby={id} className={GRID}>{patches.map((patch) => <Patch key={patch.id} patch={patch} />)}</ul>
  </div>;
}

export function Jackets() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-jackets"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_jackets");
      if (error) throw error;
      return data as unknown as JacketData;
    },
  });
  return <FlyboardSection label="Jackets" bodyClassName="space-y-6" heading={
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Shirt className="h-5 w-5 shrink-0 text-secondary" />Jackets</h2>
    }>
    <p className="max-w-3xl text-base text-muted-foreground">Patches are stitched on for good. A chalk outline is one still to earn.</p>
    {isLoading ? <p className="text-base text-muted-foreground">Loading jackets…</p> : error || !data ? <p role="alert" className="text-base text-destructive">Jackets could not be loaded. Please try again.</p> : <>
      <Jacket title="Your jacket" note="Patches you have earned, with the ones still out there." patches={data.mine} empty="No patches yet. Add a tail number or a rental flight to earn your first." />
      <div className="border-t-[0.5px] pt-5"><Jacket title="Chapter jacket" note="Patches the chapter has earned together." patches={nextStopOnly(data.chapter)} empty="The chapter's first patch is still out there." /></div>
    </>}
  </FlyboardSection>;
}
