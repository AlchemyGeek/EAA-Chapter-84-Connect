import { describe, expect, it } from "vitest";
import { celebrationTitle, chapterNewsTitle, earnedDate, nextParticipationMilestone, nextTierLine, participationLine, patchLine, stitchSteps, stitching, welcomeProgress, type FlyboardPatch } from "./patches";

const patch = (values: Partial<FlyboardPatch> = {}): FlyboardPatch => ({ id: "regular", scope: "pilot", name: "Regular", description: "Fly at least once a week for four weeks in a row.", emblem: "calendar-check", color: "sand", tiered: false, silver_threshold: null, gold_threshold: null, tier_unit: null, until: null, tier: 0, earned_on: null, detail: null, earner: null, is_new: false, ...values });

describe("Flyboard patches", () => {
  it("shows plain, silver, then gold stitching as a feat is repeated", () => {
    expect([0, 1, 2, 3].map(stitching)).toEqual(["outline", "plain", "silver", "gold"]);
  });
  it("says what the next stitching needs", () => {
    const regular = patch({ tiered: true, silver_threshold: 8, gold_threshold: 12, tier_unit: "weeks in a row" });
    expect(nextTierLine({ ...regular, tier: 1 })).toBe("Silver stitching at 8 weeks in a row.");
    expect(nextTierLine({ ...regular, tier: 2 })).toBe("Gold stitching at 12 weeks in a row.");
    expect(nextTierLine({ ...regular, tier: 3 })).toBeNull();
    expect(nextTierLine({ ...regular, tier: 0 })).toBeNull();
    expect(nextTierLine(patch({ tier: 1 }))).toBeNull();
  });
  it("an unearned patch says how to earn it, with its end date while open", () => {
    expect(patchLine(patch())).toBe("Fly at least once a week for four weeks in a row.");
    expect(patchLine(patch({ until: "2027-01-31" }))).toBe("Fly at least once a week for four weeks in a row. Until January 31.");
  });
  it("a chapter patch credits the chapter as a whole, never one member", () => {
    expect(patchLine(patch({ scope: "chapter", tier: 1, earned_on: "2026-12-04", detail: "reached Bowerman Field", earner: "Jo" }))).toBe("The chapter reached Bowerman Field, Dec 4, 2026.");
    expect(patchLine(patch({ scope: "chapter", tier: 1, earned_on: "2026-12-04", detail: "reached Bowerman Field", earner: null }))).toBe("The chapter reached Bowerman Field, Dec 4, 2026.");
    expect(patchLine(patch({ scope: "chapter", tier: 1, earned_on: "2026-12-04" }))).toBe("Earned together, Dec 4, 2026.");
  });
  it("a patch of the month shows its month and year once earned", () => {
    expect(earnedDate({ earned_on: "2026-12-04", until: "2026-12-31" })).toBe("December 2026");
    expect(patchLine(patch({ tier: 1, earned_on: "2026-12-04", until: "2026-12-31", detail: "reached Paine Field" }))).toBe("Reached Paine Field, December 2026.");
  });
  it("the welcome draws flights first, then drops patches, then closes", () => {
    expect(welcomeProgress(0, 2, 3)).toEqual({ flights: 0, patches: 0, closing: false });
    expect(welcomeProgress(2, 2, 3)).toEqual({ flights: 2, patches: 0, closing: false });
    expect(welcomeProgress(5, 2, 3)).toEqual({ flights: 2, patches: 3, closing: false });
    expect(welcomeProgress(6, 2, 3)).toEqual({ flights: 2, patches: 3, closing: true });
    expect(welcomeProgress(2, 0, 1)).toEqual({ flights: 0, patches: 1, closing: true });
  });
  it("a tiered patch lists its stitching ladder with the steps already reached", () => {
    const regular = patch({ tiered: true, tier: 2, silver_threshold: 8, gold_threshold: 12, tier_unit: "weeks in a row" });
    expect(stitchSteps(regular)).toEqual([
      { label: "Plain", requirement: "Earn the patch", reached: true },
      { label: "Silver", requirement: "8 weeks in a row", reached: true },
      { label: "Gold", requirement: "12 weeks in a row", reached: false },
    ]);
    expect(stitchSteps(patch({ tier: 1 }))).toEqual([]);
  });
  it("the celebration names one new patch, a stitching upgrade, or counts several", () => {
    expect(celebrationTitle([])).toBe("");
    expect(celebrationTitle([patch({ tier: 1 })])).toBe("New patch: Regular");
    expect(celebrationTitle([patch({ tier: 2 })])).toBe("Silver stitching on Regular");
    expect(celebrationTitle([patch({ tier: 3 })])).toBe("Gold stitching on Regular");
    expect(celebrationTitle([patch({ tier: 1 }), patch({ name: "Long Legs", tier: 1 })])).toBe("2 new patches on your jacket");
  });
  it("the chapter banner names the patches and never a member", () => {
    expect(chapterNewsTitle([])).toBe("");
    expect(chapterNewsTitle([patch({ scope: "chapter", name: "Oshkosh", earner: "Jo" })])).toBe("New chapter patch: Oshkosh");
    expect(chapterNewsTitle([patch({ name: "Oshkosh" }), patch({ name: "Passport" }), patch({ name: "Full House" })])).toBe("3 new chapter patches: Oshkosh, Passport and Full House");
  });

  const participation = (count: number): FlyboardPatch => patch({
    id: "many-wings", scope: "chapter", name: "Many Wings",
    participation: { count, milestones: [5, 10, 25, 50, 75, 100].map((threshold) => ({ threshold, earned_on: count >= threshold ? "2026-12-09" : null })) },
  });

  it.each([
    [0, 5], [4, 5], [5, 10], [9, 10], [10, 25], [24, 25],
    [25, 50], [49, 50], [50, 75], [74, 75], [75, 100], [99, 100],
  ])("at %i participants the next Many Wings milestone is %i", (count, threshold) => {
    const patch = participation(count);
    expect(nextParticipationMilestone(patch.participation!)?.threshold).toBe(threshold);
    expect(participationLine(patch)).toBe(`Next milestone: ${threshold} members · ${threshold - count} to go.`);
  });

  it("completes Many Wings at 100 participants and keeps it complete above 100", () => {
    for (const count of [100, 125]) {
      const patch = participation(count);
      expect(nextParticipationMilestone(patch.participation!)).toBeNull();
      expect(participationLine(patch)).toBe("Every participation milestone has been reached.");
    }
  });

  it("credits a participation milestone to the chapter, never the member whose flight reached it", () => {
    const patch = participation(5);
    expect(patchLine({ ...patch, tier: 1, earned_on: "2026-12-09", detail: "reached 5 participating members", earner: "Jo" })).toBe("The chapter reached 5 participating members, Dec 9, 2026.");
  });
});
