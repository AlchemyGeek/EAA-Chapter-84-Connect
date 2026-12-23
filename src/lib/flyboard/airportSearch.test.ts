import { describe, expect, it } from "vitest";
import airports from "../../../supabase/functions/_shared/flyboard/airports.json";
import { searchAirports } from "./airportSearch";

describe("airport search", () => {
  it("finds Arlington by either KAWO or AWO", () => {
    for (const query of ["KAWO", "AWO", " kawo "]) {
      expect(searchAirports(airports, query)[0]).toMatchObject({ ident: "AWO", name: "Arlington Municipal" });
    }
  });
  it("recognizes other continental K-prefixed identifiers", () => {
    expect(searchAirports(airports, "KPAE")[0].ident).toBe("PAE");
    expect(searchAirports(airports, "KSEA")[0].ident).toBe("SEA");
  });
  it("preserves identifiers with digits instead of inventing K aliases", () => {
    expect(searchAirports(airports, "S43")[0].name).toBe("Harvey Field");
    expect(searchAirports(airports, "KS43")).toEqual([]);
  });
  it("does not invent K aliases for Alaska, Hawaii or territories", () => {
    for (const [ident, state] of [["ANC", "AK"], ["HNL", "HI"], ["ABC", "PR"], ["XYZ", "GU"]]) {
      const fields = [{ ident, state, name: "Example airport" }];
      expect(searchAirports(fields, ident)).toEqual(fields);
      expect(searchAirports(fields, `K${ident}`)).toEqual([]);
    }
  });
  it("keeps name and partial identifier search", () => {
    expect(searchAirports(airports, "arlington").some((airport) => airport.ident === "AWO")).toBe(true);
    expect(searchAirports(airports, "AW").some((airport) => airport.ident === "AWO")).toBe(true);
  });
  it("prioritizes an exact identifier before name matches and limits results", () => {
    const exact = { ident: "AWO", state: "WA", name: "Arlington Municipal" };
    const fields = [...Array.from({ length: 8 }, (_, i) => ({ ident: `X${i}`, state: "WA", name: "KAWO nearby" })), exact];
    expect(searchAirports(fields, "KAWO")[0]).toEqual(exact);
    expect(searchAirports(fields, "KAWO")).toHaveLength(6);
    expect(searchAirports(fields, " ")).toEqual([]);
  });
});