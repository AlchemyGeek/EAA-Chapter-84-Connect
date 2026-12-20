import { describe, expect, it } from "vitest";
import { isValidUSRegistration, normalizeUSRegistration, parseCommaSeparatedUSRegistrations, usRegistrationToIcao24 } from "./tailNumbers";

describe("US tail numbers", () => {
  it("reads multiple comma-separated N numbers", () => {
    expect(parseCommaSeparatedUSRegistrations("N117ZS, N8437D")).toEqual(["N117ZS", "N8437D"]);
  });

  it("normalizes and deduplicates comma-separated registrations", () => {
    expect(parseCommaSeparatedUSRegistrations(" n-117zs, N117ZS, n8437d, ")).toEqual(["N117ZS", "N8437D"]);
  });

  it("accepts an empty aircraft list", () => {
    expect(parseCommaSeparatedUSRegistrations("")).toEqual([]);
  });

  it("rejects a list containing an invalid registration before it can be saved", () => {
    expect(() => parseCommaSeparatedUSRegistrations("N117ZS, N12IO")).toThrow("N12IO doesn’t look like a US registration.");
  });

  it("normalizes case, whitespace, and an optional dash", () => {
    expect(normalizeUSRegistration(" n-84kf ")).toBe("N84KF");
  });

  it("accepts numeric and letter-suffix registrations", () => {
    for (const tail of ["N1", "N99999", "N84KF", "N123AB", "N1234A"]) {
      expect(isValidUSRegistration(tail)).toBe(true);
    }
  });

  it("rejects invalid US registrations", () => {
    for (const tail of ["N0ABC", "N12345A", "N1234AB", "N12IO", "C-FLYB", "N12A3"]) {
      expect(isValidUSRegistration(tail)).toBe(false);
    }
  });

  it("uses the first allocated address for N1", () => {
    expect(usRegistrationToIcao24("N1")).toBe("a00001");
  });

  it("matches a published registration/address pair", () => {
    expect(usRegistrationToIcao24("N456TS")).toBe("a58a20");
    expect(usRegistrationToIcao24("N8437D")).toBe("ab8e4f");
  });

  it("handles the end of the numeric allocation", () => {
    expect(usRegistrationToIcao24("N99999")).toBe("adf7c7");
  });
});
