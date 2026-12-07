import type { LightwellBeaconGlobalStatisticsResponse } from 'services/Lightwell/BeaconApi';

const MOCK_MONTH_COUNT = 12;

// The first few months are zero, like a member with a short history, so the drawer's
// "first month with data" trimming is visible when mocks are on.
const GLOBAL_COUNTS = [0, 0, 0, 12, 28, 35, 40, 55, 38, 72, 66, 90];
const CID_COUNTS = [0, 0, 0, 1, 3, 5, 5, 8, 4, 11, 9, 14];
const SHARED_VULNERABILITIES = [0, 0, 0, 1, 1, 2, 2, 3, 2, 5, 4, 6];
const SHARED_PACKAGES = [0, 0, 0, 0, 1, 1, 1, 2, 1, 3, 2, 4];

/**
 * Mock `global_statistics` response, shaped like the real one: the trailing 12 UTC calendar
 * months ending at `now`, oldest first, every series present for every month (1-12, no year).
 * Only used when `LIGHTWELL_BEACON_USE_MOCK` is on.
 */
export const getMockBeaconGlobalStatistics = (
  now = new Date(),
): LightwellBeaconGlobalStatisticsResponse => {
  const months = Array.from(
    { length: MOCK_MONTH_COUNT },
    (_, i) =>
      new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MOCK_MONTH_COUNT - 1 - i), 1),
      ).getUTCMonth() + 1,
  );

  return {
    total_vulnerabilities: months.map((month, i) => ({
      month,
      global_count: GLOBAL_COUNTS[i],
      cid_count: CID_COUNTS[i],
    })),
    shared_vulnerabilities: months.map((month, i) => ({
      month,
      cid_count: SHARED_VULNERABILITIES[i],
    })),
    shared_packages: months.map((month, i) => ({ month, cid_count: SHARED_PACKAGES[i] })),
  };
};
