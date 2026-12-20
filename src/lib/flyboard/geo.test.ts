import { describe, expect, it } from "vitest";
import { haversineNm, trackDistanceNm } from "./geo";

const HARVEY = { latitude: 47.9083, longitude: -122.2815 };
const OSHKOSH = { latitude: 43.9844, longitude: -88.5570 };

describe("Flyboard distances", () => {
  it("returns zero for the same field", () => {
    expect(haversineNm(HARVEY, HARVEY)).toBe(0);
  });

  it("calculates a plausible Harvey to Oshkosh great-circle distance", () => {
    expect(haversineNm(HARVEY, OSHKOSH)).toBeGreaterThan(1400);
    expect(haversineNm(HARVEY, OSHKOSH)).toBeLessThan(1500);
  });

  it("sums every track segment", () => {
    const points = [HARVEY, OSHKOSH, HARVEY];
    expect(trackDistanceNm(points)).toBeCloseTo(2 * haversineNm(HARVEY, OSHKOSH), 8);
  });
});
