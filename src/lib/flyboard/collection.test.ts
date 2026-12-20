import { describe, expect, it } from "vitest";
import { collectionAircraftFilter } from "../../../supabase/functions/_shared/flyboard/collection";

describe("flight collection aircraft selection", () => {
  it("checks the explicitly requested N5512E even when it is rental-only", () => {
    const aircraftId = "59d0f7c4-f6e0-4abe-bcf4-6100e18923de";
    const links = [{ aircraft_id: aircraftId, relationship: "rental" }];
    const [column, value] = collectionAircraftFilter(aircraftId);
    expect(links.filter((link) => link[column as keyof typeof link] === value)).toEqual(links);
    expect([column, value]).toEqual(["aircraft_id", aircraftId]);
  });

  it("does not collect saved rentals during a fleet-wide update", () => {
    const [column, value] = collectionAircraftFilter();
    const links = [{ aircraft_id: "rental", relationship: "rental" }, { aircraft_id: "owner", relationship: "owned" }];
    expect(links.filter((link) => link[column as keyof typeof link] === value)).toEqual([links[1]]);
  });
});