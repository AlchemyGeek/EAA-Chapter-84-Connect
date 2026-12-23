import { describe, expect, it } from "vitest";
import { annualJourneyPosition, journeyPosition, type JourneyStop } from "./journey";
import { haversineNm } from "./geo";

const stops: JourneyStop[] = [
  { name: "Harvey Field", latitude: 47.9083, longitude: -122.2815, position: 0 },
  { name: "Oshkosh", latitude: 43.9844, longitude: -88.557, position: 1 },
  { name: "Harvey Field", latitude: 47.9083, longitude: -122.2815, position: 2 },
];
const leg = haversineNm(stops[0], stops[1]);

describe("Shared chapter journey", () => {
  it("keeps the annual journey finished after a whole world route instead of starting another lap", () => {
    const journey = annualJourneyPosition(stops, leg * 3);
    expect(journey?.finished).toBe(true);
    expect(journey?.fraction).toBe(1);
    expect(journey?.completed.map((stop) => stop.name)).toEqual(["Oshkosh", "Harvey Field"]);
    expect(journey?.total).toBe(leg * 3);
  });
  it("starts a new annual journey at zero independently of last year's distance", () => {
    expect(annualJourneyPosition(stops, leg)?.completed.map((stop) => stop.name)).toEqual(["Oshkosh"]);
    expect(annualJourneyPosition(stops, 0)?.completed).toEqual([]);
    expect(annualJourneyPosition(stops, 0)?.from.name).toBe("Harvey Field");
  });
  it("starts at Harvey Field with Oshkosh next and no miles", () => {
    const journey = journeyPosition(stops, 0);
    expect(journey?.from.name).toBe("Harvey Field");
    expect(journey?.to.name).toBe("Oshkosh");
    expect(journey?.flown).toBe(0);
    expect(journey?.lap).toBe(1);
  });
  it("uses straight-line nautical miles for each leg", () => {
    expect(leg).toBeCloseTo(1418, -1);
    expect(journeyPosition(stops, leg / 2)?.fraction).toBeCloseTo(0.5);
    expect(journeyPosition(stops, leg / 2)?.toGo).toBeCloseTo(leg / 2);
  });
  it("moves to the next leg as soon as a stop is reached", () => {
    const journey = journeyPosition(stops, leg);
    expect(journey?.from.name).toBe("Oshkosh");
    expect(journey?.to.name).toBe("Harvey Field");
    expect(journey?.completed.map((stop) => stop.name)).toEqual(["Oshkosh"]);
    expect(journey?.flown).toBe(0);
  });
  it("starts a second lap after completing the route", () => {
    const journey = journeyPosition(stops, leg * 2 + 100);
    expect(journey?.lap).toBe(2);
    expect(journey?.from.name).toBe("Harvey Field");
    expect(journey?.flown).toBeCloseTo(100);
  });
  it("does not draw negative or invalid progress", () => {
    expect(journeyPosition(stops, -1)?.flown).toBe(0);
    expect(journeyPosition(stops, Number.NaN)?.flown).toBe(0);
    expect(journeyPosition([], 100)).toBeNull();
  });
});