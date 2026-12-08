import { describe, expect, it } from "vitest";
import {
  availableMembershipStatisticsYears,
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

  it("assigns December activity to the newly opened year", () => {
    expect(membershipStatisticsYearAt(new Date(2026, 11, 15))).toBe(2027);
    expect(membershipStatisticsYearAt(new Date(2027, 0, 15))).toBe(2027);
    expect(membershipStatisticsYearAt(new Date(2027, 10, 30))).toBe(2027);
  });

  it("orders monthly charts from December through November", () => {
    expect(membershipStatisticsMonthIndex(new Date(2026, 11, 8))).toBe(0);
    expect(membershipStatisticsMonthIndex(new Date(2027, 0, 15))).toBe(1);
    expect(membershipStatisticsMonthIndex(new Date(2027, 10, 15))).toBe(11);
  });

  it("shows December when a new year opens and all months for prior years", () => {
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2026, 11, 8))).toBe(0);
    expect(lastVisibleStatisticsMonthIndex(2026, new Date(2026, 11, 8))).toBe(11);
  });

  it("advances the visible month after the current calendar year begins", () => {
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2027, 0, 15))).toBe(1);
    expect(lastVisibleStatisticsMonthIndex(2027, new Date(2027, 6, 15))).toBe(7);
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
