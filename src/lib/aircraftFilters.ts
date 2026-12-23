export const AIRCRAFT_FILTERS = [
  { id: "owned", label: "Own an aircraft", field: "aircraft_owned" },
  { id: "built", label: "Built an aircraft", field: "aircraft_built" },
  { id: "project", label: "Active project", field: "aircraft_project" },
] as const;

export type AircraftFilter = (typeof AIRCRAFT_FILTERS)[number]["id"];

type AircraftFields = {
  aircraft_owned: string | null;
  aircraft_built: string | null;
  aircraft_project: string | null;
};

/** With several choices, a member needs to match any one of them. */
export function matchesAircraftFilters(member: AircraftFields, selected: AircraftFilter[]) {
  if (selected.length === 0) return true;

  return selected.some((id) => {
    const filter = AIRCRAFT_FILTERS.find((option) => option.id === id);
    return filter ? Boolean(member[filter.field]?.trim()) : false;
  });
}
