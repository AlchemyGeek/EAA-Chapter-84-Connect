export type Point = { latitude: number; longitude: number; time: number; airborne: boolean };
export type Flight = {
  providerKey: string;
  departureTime: number;
  arrivalTime: number;
  departureField: string | null;
  arrivalField: string | null;
  track: Point[];
};

export interface FlightProvider {
  name: "flyitaly" | "opensky";
  historyDays: number;
  flights(icao24: string, from: string, to: string): Promise<Flight[]>;
  track(icao24: string, date: string): Promise<Point[]>;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function canonicalField(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const ident = value.trim().toUpperCase();
  return /^K[A-Z]{3}$/.test(ident) ? ident.slice(1) : ident;
}

export function parseFlyItalyFlights(payload: unknown): Flight[] {
  const root = record(payload);
  if (!root || !Array.isArray(root.flights)) throw new Error("Unsupported flight-history response");
  return root.flights.flatMap((value) => {
    const flight = record(value);
    if (!flight) return [];
    const from = record(flight.from);
    const to = record(flight.to);
    const start = Number(from?.time ?? flight.first_seen);
    const end = Number(to?.time ?? flight.last_seen);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end < start) return [];
    return [{
      providerKey: `${flight.icao ?? root.icao}:${start}:${end}`,
      departureTime: start,
      arrivalTime: end,
      departureField: canonicalField(from?.airport),
      arrivalField: canonicalField(to?.airport),
      track: [],
    }];
  });
}

export function parseFlyItalyTrack(payload: unknown): Point[] {
  const root = record(payload);
  if (!root || !Array.isArray(root.trace)) return [];
  const base = Number(root.timestamp);
  if (!Number.isFinite(base)) return [];
  return root.trace.flatMap((value) => {
    if (!Array.isArray(value) || value.length < 4) return [];
    const time = base + Number(value[0]);
    const latitude = Number(value[1]);
    const longitude = Number(value[2]);
    if (![time, latitude, longitude].every(Number.isFinite)) return [];
    return [{ time, latitude, longitude, airborne: value[3] !== "ground" }];
  }).sort((a, b) => a.time - b.time);
}

export function greatCircleNm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const radians = (value: number) => value * Math.PI / 180;
  const deltaLat = radians(b.latitude - a.latitude);
  const deltaLon = radians(b.longitude - a.longitude);
  const h = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(deltaLon / 2) ** 2;
  return 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function flightDistanceNm(flight: Flight, fields: Map<string, { latitude: number; longitude: number }>): number {
  const points = flight.track.filter((point) => point.airborne && point.time >= flight.departureTime && point.time <= flight.arrivalTime);
  if (points.length >= 2) return points.slice(1).reduce((total, point, index) => total + greatCircleNm(points[index], point), 0);
  const from = flight.departureField ? fields.get(flight.departureField) : null;
  const to = flight.arrivalField ? fields.get(flight.arrivalField) : null;
  return from && to ? greatCircleNm(from, to) : 0;
}

export class FlyItalyProvider implements FlightProvider {
  name = "flyitaly" as const;
  historyDays = 7;
  private lastRequest = 0;
  constructor(private key: string) {}

  private async get(path: string): Promise<unknown> {
    const wait = Math.max(0, 2100 - (Date.now() - this.lastRequest));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    this.lastRequest = Date.now();
    const response = await fetch(`https://api.flyitalyadsb.com/v2${path}`, {
      headers: { "X-Api-Key": this.key, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429) throw new Error("Flight lookup is busy today. Please try again tomorrow.");
      throw new Error(`Flight source unavailable (${response.status})`);
    }
    return response.json();
  }

  async flights(icao24: string, from: string, to: string): Promise<Flight[]> {
    return parseFlyItalyFlights(await this.get(`/flights/icao/${encodeURIComponent(icao24)}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`));
  }

  async track(icao24: string, date: string): Promise<Point[]> {
    return parseFlyItalyTrack(await this.get(`/history/${encodeURIComponent(icao24)}/${encodeURIComponent(date)}`));
  }
}

/** OpenSky is intentionally disabled until the chapter has its written operational-use agreement. */
export function requireApprovedProvider(name: "flyitaly" | "opensky", key: string | undefined): FlightProvider {
  if (name === "opensky") throw new Error("OpenSky requires written operational-use approval before connection.");
  if (!key) throw new Error("The FlyItalyADSB API key has not reached this draft yet.");
  return new FlyItalyProvider(key);
}