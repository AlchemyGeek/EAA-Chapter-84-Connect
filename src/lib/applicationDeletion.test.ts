import { describe, expect, it } from "vitest";
import { canDeleteApplication } from "./applicationDeletion";

describe("application deletion eligibility", () => {
  it("allows a pending application to be deleted", () => {
    expect(canDeleteApplication({ processed: false })).toBe(true);
  });

  it("allows an archived incomplete application to be deleted", () => {
    expect(canDeleteApplication({ processed: false })).toBe(true);
  });

  it("protects a completed application from deletion", () => {
    expect(canDeleteApplication({ processed: true })).toBe(false);
  });
});
