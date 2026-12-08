export const FIRST_MEMBERSHIP_STATISTICS_YEAR = 2026;

/** The next membership statistics year opens on December 1. */
export function membershipStatisticsYearAt(date: Date): number {
  return date.getFullYear() + (date.getMonth() === 11 ? 1 : 0);
}

export function availableMembershipStatisticsYears(now = new Date()): number[] {
  const currentYear = membershipStatisticsYearAt(now);
  if (currentYear < FIRST_MEMBERSHIP_STATISTICS_YEAR) return [];

  return Array.from(
    { length: currentYear - FIRST_MEMBERSHIP_STATISTICS_YEAR + 1 },
    (_, index) => currentYear - index,
  );
}

/** Monthly charts run December through November within a statistics year. */
export function membershipStatisticsMonthIndex(date: Date): number {
  return date.getMonth() === 11 ? 0 : date.getMonth() + 1;
}

export function lastVisibleStatisticsMonthIndex(selectedYear: number, now = new Date()): number {
  const currentYear = membershipStatisticsYearAt(now);
  if (selectedYear < currentYear) return 11;
  return membershipStatisticsMonthIndex(now);
}

/** The prior year remains live through December and freezes on January 1. */
export function isHistoricalStatisticsYear(selectedYear: number, now = new Date()): boolean {
  return selectedYear < now.getFullYear();
}
