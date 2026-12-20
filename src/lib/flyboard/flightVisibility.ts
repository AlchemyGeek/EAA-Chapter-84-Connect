export const DEFAULT_MY_FLIGHTS_ONLY = false;

export function flightsInScope<T extends { own: boolean }>(flights: T[], myFlightsOnly = DEFAULT_MY_FLIGHTS_ONLY): T[] {
  return myFlightsOnly ? flights.filter((flight) => flight.own) : flights;
}