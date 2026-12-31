import { describe, expect, it } from "vitest";
import { missingProfileSections, profileReminderDue } from "./profileCompletion";

describe("profile completion", () => {
  it("accepts email alone without asking for a phone", () => {
    expect(missingProfileSections({ email: "member@example.test" }).contact).toBe(false);
  });
  it("accepts either phone as an alternative contact method", () => {
    expect(missingProfileSections({ home_phone: "555-0100" }).contact).toBe(false);
    expect(missingProfileSections({ cell_phone: "555-0100" }).contact).toBe(false);
  });
  it("detects blank sections, including whitespace", () => {
    expect(missingProfileSections({ email: "  ", ratings: " " })).toEqual({ contact: true, aviation: true });
  });
  it("accepts any one aviation field without requiring ownership", () => {
    for (const key of ["ratings", "aircraft_owned", "aircraft_built", "aircraft_project"]) {
      expect(missingProfileSections({ [key]: "Something" }).aviation).toBe(false);
    }
  });
  it("accepts Renting alone as aviation information", () => {
    expect(missingProfileSections({ renting: true }).aviation).toBe(false);
    expect(missingProfileSections({ renting: false }).aviation).toBe(true);
  });
  it("does not nudge someone who opted out of aviation visibility", () => {
    expect(missingProfileSections({}, false).aviation).toBe(false);
  });
  it("returns at exactly 30 days, not before", () => {
    const last = "2026-12-01T12:00:00Z";
    expect(profileReminderDue({ disabled: false, last_reminded_at: last }, Date.parse("2026-12-31T11:59:59Z"))).toBe(false);
    expect(profileReminderDue({ disabled: false, last_reminded_at: last }, Date.parse("2026-12-31T12:00:00Z"))).toBe(true);
  });
  it("permanent opt-out never becomes due", () => {
    expect(profileReminderDue({ disabled: true, last_reminded_at: null })).toBe(false);
  });
  it("starts with a reminder when there is no preference", () => {
    expect(profileReminderDue(null)).toBe(true);
  });
});