import { describe, expect, it } from "vitest";
import { DEFAULT_MY_FLIGHTS_ONLY, flightsInScope } from "./flightVisibility";

describe("Flyboard flight scope", () => {
  const flights = [
    { id: "owned", own: true },
    { id: "chapter", own: false },
    { id: "claimed-rental", own: true },
    { id: "anonymous", own: false },
  ];

  it("defaults off and shows all chapter flights", () => {
    expect(DEFAULT_MY_FLIGHTS_ONLY).toBe(false);
    expect(flightsInScope(flights).map((flight) => flight.id)).toEqual(["owned", "chapter", "claimed-rental", "anonymous"]);
  });

  it("shows only the member's attributed flights when on, including claimed rentals", () => {
    expect(flightsInScope(flights, true).map((flight) => flight.id)).toEqual(["owned", "claimed-rental"]);
  });

  it("restores chapter flights when switched off", () => {
    expect(flightsInScope(flights, false)).toHaveLength(4);
  });

  it("does not substitute chapter flights when the member has none", () => {
    expect(flightsInScope([{ id: "chapter", own: false }], true)).toEqual([]);
  });
});
import { FLIGHT_PERIODS, flightPeriod, flightsInPeriod } from "./flightVisibility";
describe("Flyboard shared flying period", () => {
  const now = new Date("2026-12-24T03:00:00Z"); // December 23 in Pacific time
  it("defaults to 30 days and accepts only the four offered windows", () => {
    expect(flightPeriod(null)).toBe(30);
    expect(flightPeriod("31")).toBe(30);
    expect(FLIGHT_PERIODS.map((period) => flightPeriod(String(period)))).toEqual([7, 30, 60, 90]);
  });
  it.each([7, 30, 60, 90])("includes exactly %i Pacific calendar days, excluding future flights", (days) => {
    const ago = (age: number) => new Date(Date.parse("2026-12-23T12:00:00Z") - age * 86400000).toISOString().slice(0, 10);
    const flights = [{ date: ago(0) }, { date: ago(days - 1) }, { date: ago(days) }, { date: ago(-1) }];
    expect(flightsInPeriod(flights, days, now)).toEqual(flights.slice(0, 2));
  });
  it("combines the selected period with personal attribution including claimed rentals", () => {
    const rows = [{ id: "rental", own: true, date: "2026-12-22" }, { id: "other", own: false, date: "2026-12-22" }, { id: "older", own: true, date: "2026-11-01" }];
    expect(flightsInPeriod(flightsInScope(rows, true), 7, now).map((f) => f.id)).toEqual(["rental"]);
  });
});
