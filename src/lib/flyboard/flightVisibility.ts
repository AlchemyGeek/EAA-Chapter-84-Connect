export const DEFAULT_MY_FLIGHTS_ONLY = false;

export function flightsInScope<T extends { own: boolean }>(flights: T[], myFlightsOnly = DEFAULT_MY_FLIGHTS_ONLY): T[] {
  return myFlightsOnly ? flights.filter((flight) => flight.own) : flights;
}

export const FLIGHT_PERIODS = [7, 30, 60, 90] as const;
export function flightPeriod(value: string | null): number {
  return FLIGHT_PERIODS.includes(Number(value) as typeof FLIGHT_PERIODS[number]) ? Number(value) : 30;
}

/** Same inclusive Pacific calendar-day window as the activity summary. */
export function flightsInPeriod<T extends { date: string }>(flights: T[], days: number, now = new Date()): T[] {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const cutoff = new Date(Date.parse(`${today}T12:00:00Z`) - (days - 1) * 86400000).toISOString().slice(0, 10);
  return flights.filter((flight) => flight.date >= cutoff && flight.date <= today);
}
