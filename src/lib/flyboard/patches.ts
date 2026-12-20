export type ParticipationMilestone = { threshold: number; earned_on: string | null };
export type ParticipationProgress = { count: number; milestones: ParticipationMilestone[] };

export type FlyboardPatch = {
  id: string;
  scope: "pilot" | "chapter";
  name: string;
  description: string;
  emblem: string;
  color: string;
  tiered: boolean;
  silver_threshold: number | null;
  gold_threshold: number | null;
  tier_unit: string | null;
  until: string | null;
  tier: number;
  earned_on: string | null;
  detail: string | null;
  earner: string | null;
  is_new: boolean;
  participation?: ParticipationProgress | null;
};

export type Stitching = "outline" | "plain" | "silver" | "gold";

export function stitching(tier: number): Stitching {
  if (!(tier >= 1)) return "outline";
  return tier >= 3 ? "gold" : tier === 2 ? "silver" : "plain";
}

/** What repeating the feat earns next; null when there is no further stitching. */
export function nextTierLine(patch: Pick<FlyboardPatch, "tiered" | "tier" | "silver_threshold" | "gold_threshold" | "tier_unit">): string | null {
  if (!patch.tiered || patch.tier < 1 || patch.tier >= 3) return null;
  const threshold = patch.tier === 1 ? patch.silver_threshold : patch.gold_threshold;
  if (!threshold) return null;
  return `${patch.tier === 1 ? "Silver" : "Gold"} stitching at ${threshold}${patch.tier_unit ? ` ${patch.tier_unit}` : ""}.`;
}

/** The next participation target, independent of the three-level stitching used by other patches. */
export function nextParticipationMilestone(participation: Pick<ParticipationProgress, "count" | "milestones">): ParticipationMilestone | null {
  return participation.milestones.filter((milestone) => milestone.threshold > participation.count).sort((a, b) => a.threshold - b.threshold)[0] ?? null;
}

/** Progress beneath Many Wings; null for patches without participation milestones. */
export function participationLine(patch: Pick<FlyboardPatch, "participation">): string | null {
  const participation = patch.participation;
  if (!participation) return null;
  const next = nextParticipationMilestone(participation);
  if (!next) return "Every participation milestone has been reached.";
  return `Next milestone: ${next.threshold} members · ${next.threshold - participation.count} to go.`;
}

const day = (value: string) => new Date(`${value}T12:00:00`);

/** A patch of the month shows its month and year once earned; others show the day. */
export function earnedDate(patch: Pick<FlyboardPatch, "earned_on" | "until">): string {
  if (!patch.earned_on) return "";
  return patch.until
    ? day(patch.earned_on).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : day(patch.earned_on).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** The single line under a patch: how to earn it, or the flight that earned it. */
export function patchLine(patch: FlyboardPatch): string {
  if (patch.tier < 1) return patch.until ? `${patch.description} Until ${day(patch.until).toLocaleDateString("en-US", { month: "long", day: "numeric" })}.` : patch.description;
  const date = earnedDate(patch);
  if (patch.scope === "chapter") {
    // A chapter patch belongs to the chapter as a whole, never to the member whose flight completed it.
    if (patch.detail) return `The chapter ${patch.detail}, ${date}.`;
    return `Earned together, ${date}.`;
  }
  if (patch.detail) return `${patch.detail.charAt(0).toUpperCase()}${patch.detail.slice(1)}, ${date}.`;
  return `Earned ${date}.`;
}

/** How much of the welcome is on screen at a step: flights first, then patches, then the closing line. */
export function welcomeProgress(step: number, flights: number, patches: number) {
  const safe = Math.max(0, Math.floor(step) || 0);
  return { flights: Math.min(flights, safe), patches: Math.min(patches, Math.max(0, safe - flights)), closing: safe > flights + patches };
}

export type StitchStep = { label: "Plain" | "Silver" | "Gold"; requirement: string; reached: boolean };

/** The stitching ladder of a tiered patch, lowest first; empty for a patch with a single stitching. */
export function stitchSteps(patch: Pick<FlyboardPatch, "tiered" | "tier" | "silver_threshold" | "gold_threshold" | "tier_unit">): StitchStep[] {
  if (!patch.tiered) return [];
  const amount = (threshold: number) => `${threshold}${patch.tier_unit ? ` ${patch.tier_unit}` : ""}`;
  const steps: StitchStep[] = [{ label: "Plain", requirement: "Earn the patch", reached: patch.tier >= 1 }];
  if (patch.silver_threshold) steps.push({ label: "Silver", requirement: amount(patch.silver_threshold), reached: patch.tier >= 2 });
  if (patch.gold_threshold) steps.push({ label: "Gold", requirement: amount(patch.gold_threshold), reached: patch.tier >= 3 });
  return steps.length > 1 ? steps : [];
}

const listNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? "");

/** Heading of the celebration for a member's own newly earned or upgraded patches. */
export function celebrationTitle(patches: Pick<FlyboardPatch, "name" | "tier">[]): string {
  if (!patches.length) return "";
  if (patches.length > 1) return `${patches.length} new patches on your jacket`;
  const [patch] = patches;
  return patch.tier >= 2 ? `${patch.tier >= 3 ? "Gold" : "Silver"} stitching on ${patch.name}` : `New patch: ${patch.name}`;
}

/** Headline of the banner for patches the chapter earned together; it never names a member. */
export function chapterNewsTitle(patches: Pick<FlyboardPatch, "name">[]): string {
  if (!patches.length) return "";
  return patches.length === 1 ? `New chapter patch: ${patches[0].name}` : `${patches.length} new chapter patches: ${listNames(patches.map((patch) => patch.name))}`;
}
