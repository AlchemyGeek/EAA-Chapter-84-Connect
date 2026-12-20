import { useState } from "react";
import { nextTierLine, participationLine, patchLine, stitching, type FlyboardPatch } from "@/lib/flyboard/patches";
import { cn } from "@/lib/utils";
import { PatchCard } from "./PatchCard";
import { PatchEmblem } from "./PatchEmblem";

const STITCH_LABEL = { silver: "Silver stitching", gold: "Gold stitching" };

/** A patch on a jacket. Tapping it opens its card unless `interactive` is off. */
export function Patch({ patch, className, interactive = true }: { patch: FlyboardPatch; className?: string; interactive?: boolean }) {
  const [open, setOpen] = useState(false);
  const stitch = stitching(patch.tier);
  const earned = stitch !== "outline";
  const next = nextTierLine(patch);
  const participation = participationLine(patch);
  const face = <>
    <span className="relative block">
      <PatchEmblem patch={patch} />
      {earned && patch.is_new && <span className="absolute -right-3 -top-1 rounded-full border-[0.5px] border-accent bg-background px-2 text-sm font-semibold text-foreground">new</span>}
    </span>
    <span className={cn("block break-words text-base font-semibold leading-tight", !earned && "text-muted-foreground")}>{patch.name}</span>
  </>;
  return <li className={cn("flex min-w-0 flex-col items-center gap-1 text-center", className)} data-patch={patch.id} data-earned={earned}>
    {interactive
      ? <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${patch.name} patch details`} className="flex min-h-[44px] min-w-[44px] max-w-full flex-col items-center gap-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{face}</button>
      : <div className="flex max-w-full flex-col items-center gap-1">{face}</div>}
    {earned && stitch !== "plain" && <p className="text-base font-medium text-secondary">{STITCH_LABEL[stitch]}</p>}
    <p className="break-words text-base leading-snug text-muted-foreground">{patchLine(patch)}</p>
    {next && <p className="break-words text-base leading-snug text-muted-foreground">{next}</p>}
    {participation && <p className="break-words text-base leading-snug text-muted-foreground">{participation}</p>}
    {interactive && <PatchCard patch={open ? patch : null} onClose={() => setOpen(false)} />}
  </li>;
}
