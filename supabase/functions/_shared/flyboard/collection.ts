/** Explicit lookups include rentals; fleet-wide updates remain owned-aircraft only. */
export function collectionAircraftFilter(aircraftId?: string): [string, string] {
  return aircraftId ? ["aircraft_id", aircraftId] : ["relationship", "owned"];
}