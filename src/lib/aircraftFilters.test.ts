import { describe, expect, it } from "vitest";
import { matchesAircraftFilters } from "./aircraftFilters";

const member = (owned = "", built = "", project = "") => ({
  aircraft_owned: owned || null,
  aircraft_built: built || null,
  aircraft_project: project || null,
});

describe("aircraft filters", () => {
  it("leaves the directory unfiltered when nothing is selected", () => {
    expect(matchesAircraftFilters(member(), [])).toBe(true);
  });

  it("finds members who own an aircraft", () => {
    expect(matchesAircraftFilters(member("N123AB"), ["owned"])).toBe(true);
    expect(matchesAircraftFilters(member("", "Zenith CH 750"), ["owned"])).toBe(false);
  });

  it("finds members who built an aircraft", () => {
    expect(matchesAircraftFilters(member("", "RV-8"), ["built"])).toBe(true);
    expect(matchesAircraftFilters(member("N123AB"), ["built"])).toBe(false);
  });

  it("finds members with an active project", () => {
    expect(matchesAircraftFilters(member("", "", "Kitfox"), ["project"])).toBe(true);
    expect(matchesAircraftFilters(member("", "RV-8"), ["project"])).toBe(false);
  });

  it("matches any selected aircraft choice", () => {
    expect(matchesAircraftFilters(member("", "RV-8"), ["owned", "built"])).toBe(true);
    expect(matchesAircraftFilters(member(), ["owned", "built"])).toBe(false);
  });

  it("does not treat whitespace as aircraft information", () => {
    expect(matchesAircraftFilters({
      aircraft_owned: "  ",
      aircraft_built: "\t",
      aircraft_project: "\n",
    }, ["owned", "built", "project"])).toBe(false);
  });
});
