import { describe, expect, it } from "vitest";
import { hasUnsyncedRosterChanges } from "./rosterSync";

const members = [
  { key_id: 1, updated_at: "2026-12-08T10:00:00Z" },
  { key_id: 2, updated_at: "2026-12-09T10:00:00Z" },
];

describe("Import unsynced-changes warning", () => {
  it("does not warn when nothing differs from the last import", () => {
    expect(hasUnsyncedRosterChanges([], members, null)).toBe(false);
  });
  it("warns when there are changes and nobody has marked data synced", () => {
    expect(hasUnsyncedRosterChanges([1], members, null)).toBe(true);
  });
  it("does not warn when every changed member was edited before the shared sync time", () => {
    expect(hasUnsyncedRosterChanges([1, 2], members, "2026-12-09T12:00:00Z")).toBe(false);
  });
  it("warns when a changed member was edited after the shared sync time", () => {
    expect(hasUnsyncedRosterChanges([1, 2], members, "2026-12-09T09:00:00Z")).toBe(true);
  });
  it("ignores later edits to members that do not differ from the last import", () => {
    expect(hasUnsyncedRosterChanges([1], members, "2026-12-09T09:00:00Z")).toBe(false);
  });
});
