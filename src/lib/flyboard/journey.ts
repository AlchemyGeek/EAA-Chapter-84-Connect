import { haversineNm, type GeoPoint } from "./geo";

export type JourneyStop = GeoPoint & { name: string; position: number };

/** Annual distance journeys finish at home rather than wrapping past a year's farthest stop. */
export function annualJourneyPosition(stops: JourneyStop[], miles: number) {
  const journey = journeyPosition(stops, miles);
  if (!journey) return null;
  if (journey.total < journey.lapDistance) return { ...journey, finished: false };
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  const from = ordered[ordered.length - 2];
  const to = ordered[ordered.length - 1];
  const distance = haversineNm(from, to);
  return { ...journey, from, to, distance, flown: distance, toGo: 0, fraction: 1, lap: 1, completed: ordered.slice(1), finished: true };
}

export function journeyPosition(stops: JourneyStop[], miles: number) {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  const legs = ordered.slice(1).map((to, index) => ({ from: ordered[index], to, distance: haversineNm(ordered[index], to) }));
  const lapDistance = legs.reduce((sum, leg) => sum + leg.distance, 0);
  if (!legs.length || lapDistance <= 0) return null;
  const total = Number.isFinite(miles) ? Math.max(0, miles) : 0;
  const lap = Math.floor(total / lapDistance) + 1;
  let remaining = total % lapDistance;
  const completed: JourneyStop[] = [];
  for (const leg of legs) {
    if (remaining < leg.distance) return { ...leg, flown: remaining, toGo: leg.distance - remaining, fraction: remaining / leg.distance, lap, lapDistance, total, completed };
    remaining -= leg.distance;
    completed.push(leg.to);
  }
  const first = legs[0];
  return { ...first, flown: 0, toGo: first.distance, fraction: 0, lap: lap + 1, lapDistance, total, completed: [] };
}