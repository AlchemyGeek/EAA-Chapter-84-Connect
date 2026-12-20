export type RentalFlight = {
  id: string;
  /** Null when the member who added it hides their name. */
  registration: string | null;
  flight_date: string;
  departure_time: string;
  departure_field: string | null;
  arrival_field: string | null;
  duration_seconds: number;
  distance_nm: number;
  own: boolean;
  member_name: string | null;
  example: boolean;
};

const PACIFIC = "America/Los_Angeles";

export const RENTAL_FLIGHTS_PAGE_SIZE = 5;

/** Apply the display window before grouping so the limit is shared across both lists. */
export function recentRentalFlights(flights: RentalFlight[], limit = RENTAL_FLIGHTS_PAGE_SIZE) {
  return [...flights].sort((a, b) => b.departure_time.localeCompare(a.departure_time) || a.id.localeCompare(b.id)).slice(0, limit);
}

/** The signed-in member's rental flights, and the ones officers manage for others. */
export function splitRentalFlights(flights: RentalFlight[]) {
  return { mine: flights.filter((flight) => flight.own), others: flights.filter((flight) => !flight.own) };
}

/** Wording for one rental flight; a hidden member is never named. */
export function rentalFlightLabel(flight: RentalFlight) {
  const departed = new Date(flight.departure_time);
  const when = `${departed.toLocaleDateString("en-US", { timeZone: PACIFIC, month: "short", day: "numeric", year: "numeric" })} · ${departed.toLocaleTimeString("en-US", { timeZone: PACIFIC, hour: "numeric", minute: "2-digit" })} Pacific`;
  const route = `${flight.departure_field || "Unknown field"} → ${flight.arrival_field || "Unknown field"}`;
  return { when, who: flight.member_name || "a chapter member", short: `${flight.registration ? `${flight.registration} ` : ""}${route}, ${when}` };
}
