import { describe, expect, it } from "vitest";
import { flightPath } from "./flightPaths";

describe("recorded flight paths", () => {
  const arlington = { latitude: 48.1607, longitude: -122.1589 };
  it("draws a recorded Arlington-to-Arlington flight instead of a zero-length line", () => {
    const track = [arlington, { latitude: 48.25, longitude: -122.2 }, arlington];
    expect(flightPath(track, arlington, arlington)).toEqual({ recorded: true, positions: [[48.1607, -122.1589], [48.25, -122.2], [48.1607, -122.1589]] });
  });
  it("does not invent a loop when a local flight has no recorded path", () => {
    expect(flightPath([], arlington, arlington)).toEqual({ positions: [], recorded: false });
  });
  it("uses an explicitly unrecorded airport-to-airport fallback", () => {
    expect(flightPath(null, arlington, { latitude: 47.9083, longitude: -122.2815 })).toEqual({ recorded: false, positions: [[48.1607, -122.1589], [47.9083, -122.2815]] });
  });
  it("retains real observations when airports are unknown and removes invalid points", () => {
    expect(flightPath([{ latitude: 200, longitude: 0 }, arlington, arlington, { latitude: 48.25, longitude: -122.2 }], null, null).positions).toEqual([[48.1607, -122.1589], [48.25, -122.2]]);
  });
});