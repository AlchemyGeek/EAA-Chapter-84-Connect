import { describe, expect, it } from "vitest";
import { canonicalField, flightDistanceNm, parseFlyItalyFlights, parseFlyItalyTrack, requireApprovedProvider } from "../../../supabase/functions/_shared/flyboard/providers";

describe("flight provider normalization", () => {
  it("normalizes FAA and ICAO field identifiers consistently", () => {
    expect(canonicalField("KAWO")).toBe("AWO");
    expect(canonicalField("S43")).toBe("S43");
    expect(canonicalField(null)).toBeNull();
  });
  it("uses observed departure and arrival times", () => {
    const flights = parseFlyItalyFlights({ icao: "a00001", flights: [{ from: { airport: "KS43", time: 1000 }, to: { airport: "KAWO", time: 2800 }, first_seen: 900, last_seen: 2900 }] });
    expect(flights[0].departureTime).toBe(1000);
    expect(flights[0].arrivalTime).toBe(2800);
    expect(flights[0].arrivalField).toBe("AWO");
  });
  it("keeps observed hours when airport details are missing", () => {
    const flight = parseFlyItalyFlights({ flights: [{ icao: "a00001", from: null, to: null, first_seen: 1000, last_seen: 4600 }] })[0];
    expect(flight.arrivalTime - flight.departureTime).toBe(3600);
    expect(flightDistanceNm(flight, new Map())).toBe(0);
  });
  it("excludes ground positions from distance", () => {
    const flight = parseFlyItalyFlights({ flights: [{ first_seen: 1000, last_seen: 3000 }] })[0];
    flight.track = parseFlyItalyTrack({ timestamp: 1000, trace: [[0, 0, 0, "ground"], [100, 47.9, -122.3, 1000], [1000, 48.1, -122.3, 1000], [2000, 0, 0, "ground"]] });
    expect(flightDistanceNm(flight, new Map())).toBeCloseTo(12.008, 1);
  });
  it("does not enable OpenSky without written approval", () => {
    expect(() => requireApprovedProvider("opensky", "ignored")).toThrow("written operational-use approval");
  });
  it("sets the free initial history to seven days", () => {
    expect(requireApprovedProvider("flyitaly", "test-key").historyDays).toBe(7);
  });
});