import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { celebrationTitle, chapterNewsTitle, nextTierLine, patchLine, stitching, type FlyboardPatch } from "@/lib/flyboard/patches";
import { PatchCard } from "./PatchCard";
import { PatchEmblem } from "./PatchEmblem";

type PatchNews = { mine: FlyboardPatch[]; chapter: FlyboardPatch[] };
type Scope = "pilot" | "chapter";
const STITCH_LABEL = { plain: null, silver: "Silver stitching", gold: "Gold stitching", outline: null };

/** Patches not yet acknowledged, shared by the celebration and the chapter banner. */
function usePatchNews(keyId: number) {
  const queryClient = useQueryClient();
  const queryKey = ["flyboard-patch-news", keyId];
  const { data } = useQuery({
    queryKey,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_patch_news");
      if (error) throw error;
      return data as unknown as PatchNews;
    },
  });
  const seen = useMutation({
    mutationFn: async (scope: Scope) => {
      const { error } = await supabase.rpc("flyboard_patch_news_seen", { _scope: scope });
      if (error) throw error;
    },
    onMutate: (scope) => queryClient.setQueryData<PatchNews>(queryKey, (current) => current && { ...current, [scope === "pilot" ? "mine" : "chapter"]: [] }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["flyboard-jackets"] }),
  });
  return { news: data, seen };
}

/** One-time celebration of the member's own newly earned or upgraded patches. */
export function PatchCelebration({ keyId }: { keyId: number }) {
  const { news, seen } = usePatchNews(keyId);
  const patches = news?.mine ?? [];
  if (!patches.length) return null;
  const many = patches.length > 1;
  return <Dialog open onOpenChange={(open) => { if (!open) seen.mutate("pilot"); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto shadow-none sm:max-w-lg">
      <DialogHeader className="sm:text-center">
        <p className="flex items-center justify-center gap-2 text-base font-medium text-secondary"><Sparkles className="h-4 w-4" aria-hidden="true" />Nicely flown</p>
        <DialogTitle className="text-2xl">{celebrationTitle(patches)}</DialogTitle>
        <DialogDescription className="text-base">{many ? "They are stitched onto your jacket for good." : "It is stitched onto your jacket for good."}</DialogDescription>
      </DialogHeader>
      <ul aria-label="Your new patches" className={many ? "grid grid-cols-2 gap-x-4 gap-y-6 py-2" : "flex justify-center py-2"}>
        {patches.map((patch, index) => {
          const label = STITCH_LABEL[stitching(patch.tier)];
          const next = nextTierLine(patch);
          return <li key={patch.id} data-patch={patch.id} className="flyboard-patch-drop flex min-w-0 flex-col items-center gap-1 text-center" style={{ animationDelay: `${index * 0.25}s` }}>
            <div className="relative mb-2 flex items-center justify-center p-3">
              <span aria-hidden="true" className="flyboard-patch-halo absolute inset-0 rounded-full border-2 border-dashed border-accent" />
              <PatchEmblem patch={patch} className={many ? "h-24 w-24" : "h-36 w-36"} />
            </div>
            <p className="break-words text-lg font-semibold leading-tight">{patch.name}</p>
            {label && <p className="text-base font-medium text-secondary">{label}</p>}
            <p className="break-words text-base leading-snug text-muted-foreground">{patchLine(patch)}</p>
            {next && <p className="break-words text-base leading-snug text-muted-foreground">{next}</p>}
          </li>;
        })}
      </ul>
      <Button onClick={() => seen.mutate("pilot")} disabled={seen.isPending} className="min-h-[44px] w-full text-base">{many ? "Add them to my jacket" : "Add it to my jacket"}</Button>
    </DialogContent>
  </Dialog>;
}

/** Banner above the chart for patches the chapter earned together; stays until the member dismisses it. */
export function ChapterPatchBanner({ keyId }: { keyId: number }) {
  const { news, seen } = usePatchNews(keyId);
  const [open, setOpen] = useState<FlyboardPatch | null>(null);
  const patches = news?.chapter ?? [];
  if (!patches.length) return null;
  const single = patches.length === 1 ? patches[0] : null;
  return <section aria-label="New chapter patches" className="flex items-start gap-3 rounded-lg border-[0.5px] border-secondary/50 bg-secondary/10 px-4 py-3 sm:items-center">
    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
      <ul aria-label="Patches the chapter just earned" className="flex shrink-0 flex-wrap gap-2">
        {patches.map((patch) => <li key={patch.id} data-patch={patch.id} className="flyboard-patch-drop">
          <button type="button" onClick={() => setOpen(patch)} aria-haspopup="dialog" aria-label={`${patch.name} patch details`} className="block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            <PatchEmblem patch={patch} className="h-14 w-14" />
          </button>
        </li>)}
      </ul>
      <div className="min-w-0 flex-1">
        <p className="flex items-start gap-2 break-words text-lg font-semibold leading-tight"><Sparkles className="mt-1 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />{chapterNewsTitle(patches)}</p>
        <p className="break-words text-base text-muted-foreground">{single ? patchLine(single) : "Earned together. Tap a patch to see its story."}</p>
      </div>
      {single && <Button variant="outline" onClick={() => setOpen(single)} className="min-h-[44px] shrink-0 self-start text-base shadow-none sm:self-center">See the patch</Button>}
    </div>
    <Button variant="ghost" size="icon" onClick={() => seen.mutate("chapter")} disabled={seen.isPending} aria-label="Dismiss chapter patch news" className="h-11 w-11 shrink-0"><X className="h-5 w-5" /></Button>
    <PatchCard patch={open} onClose={() => setOpen(null)} />
  </section>;
}
