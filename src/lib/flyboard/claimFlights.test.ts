import { describe, expect, it } from "vitest";
import { chapterDate, claimDateError, closestFlights, type ClaimFlight } from "./claimFlights";

describe("Flyboard flight claiming", () => {
  const now = new Date("2026-12-09T00:56:00Z");
  it("uses the chapter's date, not the UTC date", () => expect(chapterDate(now)).toBe("2026-12-08"));
  it("does not allow today's flights", () => expect(claimDateError("2026-12-08", now)).not.toBeNull());
  it("allows yesterday", () => expect(claimDateError("2026-12-07", now)).toBeNull());
  it("allows exactly 30 days ago", () => expect(claimDateError("2026-11-08", now)).toBeNull());
  it("rejects 31 days ago", () => expect(claimDateError("2026-11-07", now)).not.toBeNull());
  it("rejects future dates", () => expect(claimDateError("2026-12-09", now)).not.toBeNull());
  it("shows the whole day with the nearest local departure first", () => {
    const flights = ["2026-12-07T17:00:00Z", "2026-12-07T22:00:00Z", "2026-12-07T19:00:00Z"].map((departure_time, i) => ({ id: String(i), departure_time } as ClaimFlight));
    expect(closestFlights(flights, "10:45").map((flight) => flight.id)).toEqual(["2", "0", "1"]);
  });
});