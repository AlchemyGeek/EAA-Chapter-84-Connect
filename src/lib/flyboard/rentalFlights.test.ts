import { describe, expect, it } from "vitest";
import { recentRentalFlights, RENTAL_FLIGHTS_PAGE_SIZE, rentalFlightLabel, splitRentalFlights, type RentalFlight } from "./rentalFlights";

const flight = (over: Partial<RentalFlight>): RentalFlight => ({ id: "a", registration: "N5512E", flight_date: "2026-12-06", departure_time: "2026-12-07T00:34:00Z", departure_field: "PAE", arrival_field: "PAE", duration_seconds: 3600, distance_nm: 80, own: true, member_name: null, example: false, ...over });

describe("rental flight removal list", () => {
  const history = Array.from({ length: 12 }, (_, index) => flight({ id: String(index + 1), departure_time: `2026-12-${String(index + 1).padStart(2, "0")}T20:00:00Z`, own: index % 2 === 0 }));
  it("shows only the five newest flights across both groups initially", () => {
    const visible = recentRentalFlights(history);
    expect(visible.map((row) => row.id)).toEqual(["12", "11", "10", "9", "8"]);
    const { mine, others } = splitRentalFlights(visible);
    expect(mine.length + others.length).toBe(5);
    expect(history[0].id).toBe("1");
  });
  it("reveals earlier flights in five-flight increments without duplicates", () => {
    const expanded = recentRentalFlights(history, RENTAL_FLIGHTS_PAGE_SIZE * 2);
    expect(expanded.map((row) => row.id)).toEqual(["12", "11", "10", "9", "8", "7", "6", "5", "4", "3"]);
    expect(recentRentalFlights(history, RENTAL_FLIGHTS_PAGE_SIZE * 3).length).toBe(12);
  });
  it("separates a member's own rental flights from the ones officers manage", () => {
    const { mine, others } = splitRentalFlights([flight({ id: "a" }), flight({ id: "b", own: false, member_name: "Karen Holloway" })]);
    expect(mine.map((row) => row.id)).toEqual(["a"]);
    expect(others.map((row) => row.id)).toEqual(["b"]);
  });
  it("describes a flight by tail, route and Pacific departure time", () => {
    expect(rentalFlightLabel(flight({})).short).toBe("N5512E PAE → PAE, Dec 6, 2026 · 4:34 PM Pacific");
  });
  it("never names a member who hides their name or shows their tail", () => {
    const label = rentalFlightLabel(flight({ own: false, registration: null, member_name: null }));
    expect(label.who).toBe("a chapter member");
    expect(label.short.startsWith("PAE → PAE")).toBe(true);
  });
});
