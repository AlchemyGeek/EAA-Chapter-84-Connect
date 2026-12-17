import { describe, expect, it } from "vitest";
import {
  availableMembershipStatisticsYears,
  defaultMembershipStatisticsYear,
  hasStatisticsYearStarted,
  isDateInStatisticsYear,
  isHistoricalStatisticsYear,
  lastVisibleStatisticsMonthIndex,
  membershipStatisticsMonthIndex,
  membershipStatisticsYearAt,
} from "./membershipStatisticsYears";

describe("membership statistics years", () => {
  it("starts with 2026 before the first December rollover", () => {
    expect(membershipStatisticsYearAt(new Date(2026, 10, 30))).toBe(2026);
    expect(availableMembershipStatisticsYears(new Date(2026, 10, 30))).toEqual([2026]);
  });

  it("opens 2027 on December 1, 2026", () => {
    expect(membershipStatisticsYearAt(new Date(2026, 11, 1))).toBe(2027);
    expect(availableMembershipStatisticsYears(new Date(2026, 11, 1))).toEqual([2027, 2026]);
  });

  it("opens each following year on December 1 and keeps prior years available", () => {
    expect(membershipStatisticsYearAt(new Date(2027, 10, 30))).toBe(2027);
    expect(membershipStatisticsYearAt(new Date(2027, 11, 1))).toBe(2028);
    expect(availableMembershipStatisticsYears(new Date(2027, 11, 1))).toEqual([2028, 2027, 2026]);
  });

  it("opens on the year in progress through December and moves on January 1", () => {
    expect(defaultMembershipStatisticsYear(new Date(2026, 10, 30))).toBe(2026);
    expect(defaultMembershipStatisticsYear(new Date(2026, 11, 1))).toBe(2026);
    expect(defaultMembershipStatisticsYear(new Date(2026, 11, 31))).toBe(2026);
    expect(defaultMembershipStatisticsYear(new Date(2027, 0, 1))).toBe(2027);
  });

  it("follows the same handoff every later year", () => {
    expect(availableMembershipStatisticsYears(new Date(2028, 10, 30))).toEqual([2028, 2027, 2026]);
    expect(availableMembershipStatisticsYears(new Date(2028, 11, 1))).toEqual([2029, 2028, 2027, 2026]);
    expect(defaultMembershipStatisticsYear(new Date(2028, 11, 1))).toBe(2028);
    expect(defaultMembershipStatisticsYear(new Date(2029, 0, 1))).toBe(2029);
    expect(availableMembershipStatisticsYears(new Date(2029, 3, 15))).toEqual([2029, 2028, 2027, 2026]);
  });

  it("keeps December renewals and applications in their calendar year", () => {
    const december = new Date(2026, 11, 15);
    expect(isDateInStatisticsYear(december, 2026)).toBe(true);
    expect(isDateInStatisticsYear(december, 2027)).toBe(false);
  });

  it("orders monthly charts from January through December", () => {
    expect(membershipStatisticsMonthIndex(new Date(2027, 0, 15))).toBe(0);
    expect(membershipStatisticsMonthIndex(new Date(2027, 1, 15))).toBe(1);
    expect(membershipStatisticsMonthIndex(new Date(2027, 11, 15))).toBe(11);
  });

  it("does not chart the upcoming year before January 1", () => {
    expect(hasStatisticsYearStarted(2027, new Date(2026, 11, 31))).toBe(false);
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2026, 11, 8))).toBe(-1);
    expect(lastVisibleStatisticsMonthIndex(2026, new Date(2026, 11, 8))).toBe(11);
  });

  it("starts counting the new year on January 1", () => {
    expect(hasStatisticsYearStarted(2027, new Date(2027, 0, 1))).toBe(true);
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2027, 0, 15))).toBe(0);
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2027, 6, 15))).toBe(6);
  });

  it("keeps the prior year live through December 31", () => {
    expect(isHistoricalStatisticsYear(2026, new Date(2026, 11, 1))).toBe(false);
    expect(isHistoricalStatisticsYear(2026, new Date(2026, 11, 31))).toBe(false);
  });

  it("freezes the prior year on January 1", () => {
    expect(isHistoricalStatisticsYear(2026, new Date(2027, 0, 1))).toBe(true);
    expect(isHistoricalStatisticsYear(2027, new Date(2027, 0, 1))).toBe(false);
  });
});
