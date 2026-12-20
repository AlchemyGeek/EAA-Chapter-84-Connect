import { Check } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { earnedDate, nextParticipationMilestone, participationLine, patchLine, stitchSteps, stitching, type FlyboardPatch } from "@/lib/flyboard/patches";
import { cn } from "@/lib/utils";
import { PatchEmblem } from "./PatchEmblem";

const STITCH_NAME = { plain: "Plain stitching", silver: "Silver stitching", gold: "Gold stitching" };

/** The full story of one patch: its artwork, how it was or can be earned, and its stitching ladder. */
export function PatchCard({ patch, onClose }: { patch: FlyboardPatch | null; onClose: () => void }) {
  const stitch = patch ? stitching(patch.tier) : "outline";
  const earned = stitch !== "outline";
  const steps = patch ? stitchSteps(patch) : [];
  const participation = patch?.participation;
  const nextParticipation = participation ? nextParticipationMilestone(participation) : null;
  const progressMax = nextParticipation?.threshold ?? participation?.count ?? 0;
  const progressNow = Math.min(participation?.count ?? 0, progressMax);
  return <Dialog open={!!patch} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto shadow-none sm:max-w-md">
      {patch && <>
        <div className="flex justify-center pt-2"><PatchEmblem patch={patch} className="h-36 w-36" /></div>
        <DialogHeader className="sm:text-center">
          <DialogTitle className="text-2xl">{patch.name}</DialogTitle>
          <DialogDescription className="text-base">
            {patch.scope === "chapter" ? "Chapter patch" : "Pilot patch"} · {earned ? (patch.tiered ? STITCH_NAME[stitch as keyof typeof STITCH_NAME] : "Earned") : "Still to earn"}
          </DialogDescription>
        </DialogHeader>
        <dl className="space-y-4 text-base">
          {earned && <div><dt className="font-semibold">Earned</dt><dd className="break-words text-muted-foreground">{patchLine(patch)}</dd></div>}
          <div>
            <dt className="font-semibold">{earned ? "What it takes" : "How to earn it"}</dt>
            <dd className="break-words text-muted-foreground">{earned ? patch.description : patchLine(patch)}</dd>
          </div>
        </dl>
        {participation && <div className="space-y-4 border-t-[0.5px] pt-4">
          <div>
            <h3 className="text-base font-semibold">Chapter participation</h3>
            <p className="text-base text-muted-foreground">{participation.count} {participation.count === 1 ? "member has" : "members have"} recorded a real flight.</p>
          </div>
          <div className="space-y-2">
            <div role="progressbar" aria-label="Progress toward the next participation milestone" aria-valuemin={0} aria-valuemax={progressMax} aria-valuenow={progressNow} aria-valuetext={participationLine(patch) ?? undefined} className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-accent" style={{ width: `${progressMax > 0 ? Math.min(100, Math.max(0, progressNow / progressMax * 100)) : 100}%` }} />
            </div>
            <p className="text-base font-medium text-secondary">{participationLine(patch)}</p>
          </div>
          <ol aria-label="Participation milestones" className="grid grid-cols-2 gap-x-4 gap-y-3">
            {participation.milestones.map((milestone) => {
              const reached = milestone.earned_on !== null;
              const isNext = milestone.threshold === nextParticipation?.threshold;
              return <li key={milestone.threshold} data-milestone={milestone.threshold} data-reached={reached} className={cn("flex items-start gap-2 text-base", !reached && "text-muted-foreground")}>
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[0.5px] border-muted-foreground">{reached && <Check className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}</span>
                <span className="min-w-0"><span className="font-medium">{milestone.threshold} members</span><span className="block text-sm">{reached ? earnedDate({ earned_on: milestone.earned_on, until: null }) : isNext ? "Next goal" : "Still ahead"}</span></span>
              </li>;
            })}
          </ol>
        </div>}
        {steps.length > 0 && <div className="space-y-2 border-t-[0.5px] pt-4">
          <h3 className="text-base font-semibold">Stitching</h3>
          <ol className="space-y-2">{steps.map((step) => <li key={step.label} data-reached={step.reached} className={cn("flex items-start gap-2 text-base", !step.reached && "text-muted-foreground")}>
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[0.5px] border-muted-foreground">{step.reached && <Check className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />}</span>
            <span className="min-w-0 break-words"><span className="font-medium">{step.label}</span> · {step.requirement}{step.reached ? " (reached)" : ""}</span>
          </li>)}</ol>
        </div>}
      </>}
    </DialogContent>
  </Dialog>;
}
