export type GeoPoint = { latitude: number; longitude: number };

const EARTH_RADIUS_NM = 3440.065;

export function haversineNm(a: GeoPoint, b: GeoPoint): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = radians(b.latitude - a.latitude);
  const deltaLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const h = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function trackDistanceNm(points: GeoPoint[]): number {
  return points.slice(1).reduce((total, point, index) => total + haversineNm(points[index], point), 0);
}
