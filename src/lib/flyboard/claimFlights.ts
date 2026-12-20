export type ClaimFlight = {
  id: string;
  registration: string;
  flight_date: string;
  departure_time: string;
  departure_field: string | null;
  arrival_field: string | null;
  duration_seconds: number;
  distance_nm: number;
  taken: boolean;
  example: boolean;
};

export function chapterDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function claimDateError(date: string, now = new Date()): string | null {
  const today = chapterDate(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Choose a flight date.";
  if (date === today) return "Flights show up the day after. Come back tomorrow to add this one.";
  const age = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000;
  if (!Number.isInteger(age) || age < 1 || age > 30) return "Choose yesterday or an earlier date within the last 30 days.";
  return null;
}

export function closestFlights(flights: ClaimFlight[], time: string): ClaimFlight[] {
  const [hours, minutes] = time.split(":").map(Number);
  const target = hours * 60 + minutes;
  const distance = (flight: ClaimFlight) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(flight.departure_time));
    return Math.abs(Number(parts.find((part) => part.type === "hour")?.value) * 60 + Number(parts.find((part) => part.type === "minute")?.value) - target);
  };
  return [...flights].sort((a, b) => distance(a) - distance(b) || a.departure_time.localeCompare(b.departure_time));
}