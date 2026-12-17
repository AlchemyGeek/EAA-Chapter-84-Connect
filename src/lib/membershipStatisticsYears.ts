export const FIRST_MEMBERSHIP_STATISTICS_YEAR = 2026;

/** The newest year offered: the next membership statistics year opens on December 1. */
export function membershipStatisticsYearAt(date: Date): number {
  return date.getFullYear() + (date.getMonth() === 11 ? 1 : 0);
}

/** The year shown on opening: the calendar year, so December still opens on the year in progress. */
export function defaultMembershipStatisticsYear(now = new Date()): number {
  return Math.max(now.getFullYear(), FIRST_MEMBERSHIP_STATISTICS_YEAR);
}

export function availableMembershipStatisticsYears(now = new Date()): number[] {
  const currentYear = membershipStatisticsYearAt(now);
  if (currentYear < FIRST_MEMBERSHIP_STATISTICS_YEAR) return [];

  return Array.from(
    { length: currentYear - FIRST_MEMBERSHIP_STATISTICS_YEAR + 1 },
    (_, index) => currentYear - index,
  );
}

/** Statistics cover one calendar year: January through December. */
export function membershipStatisticsMonthIndex(date: Date): number {
  return date.getMonth();
}

export function isDateInStatisticsYear(date: Date, selectedYear: number): boolean {
  return date.getFullYear() === selectedYear;
}

export function hasStatisticsYearStarted(selectedYear: number, now = new Date()): boolean {
  return selectedYear <= now.getFullYear();
}

export function lastVisibleStatisticsMonthIndex(selectedYear: number, now = new Date()): number {
  if (!hasStatisticsYearStarted(selectedYear, now)) return -1;
  if (selectedYear < now.getFullYear()) return 11;
  return membershipStatisticsMonthIndex(now);
}

/** The prior year remains live through December and freezes on January 1. */
export function isHistoricalStatisticsYear(selectedYear: number, now = new Date()): boolean {
  return selectedYear < now.getFullYear();
}
