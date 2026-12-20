type Location = { latitude: number; longitude: number };

export function flightPath(track: unknown, from: Location | null, to: Location | null): { positions: [number, number][]; recorded: boolean } {
  const positions: [number, number][] = [];
  if (Array.isArray(track)) {
    for (const value of track) {
      if (!value || typeof value !== "object") continue;
      const { latitude, longitude } = value;
      if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
      const previous = positions[positions.length - 1];
      if (!previous || previous[0] !== latitude || previous[1] !== longitude) positions.push([latitude, longitude]);
    }
  }
  if (positions.length >= 2) return { positions, recorded: true };
  if (from && to && (from.latitude !== to.latitude || from.longitude !== to.longitude)) {
    return { positions: [[from.latitude, from.longitude], [to.latitude, to.longitude]], recorded: false };
  }
  return { positions: [], recorded: false };
}