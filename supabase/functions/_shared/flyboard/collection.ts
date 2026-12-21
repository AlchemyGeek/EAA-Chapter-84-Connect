/** Explicit lookups include rentals; fleet-wide updates remain owned-aircraft only. */
export function collectionAircraftFilter(aircraftId?: string): [string, string] {
  return aircraftId ? ["aircraft_id", aircraftId] : ["relationship", "owned"];
}

/** A scheduled run stops starting new aircraft after this long, leaving the rest for the next night. */
export const SCHEDULED_TIME_BUDGET_MS = 100_000;

/** A run counts as failed only when aircraft failed and none could be updated. */
export function scheduledRunStatus(checked: number, failed: number): "completed" | "failed" {
  return failed > 0 && checked === 0 ? "failed" : "completed";
}
