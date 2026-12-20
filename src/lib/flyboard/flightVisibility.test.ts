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