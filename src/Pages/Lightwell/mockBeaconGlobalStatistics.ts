import type { BeaconGlobalStatistics } from './Beacon/types';

const MOCK_MONTH_COUNT = 6;

// TODO(LWLP-6369): delete with `useBeaconTrends`'s mock body once the endpoint exists.
const GLOBAL_COUNTS = [40, 55, 38, 72, 66, 90];
const CID_COUNTS = [5, 8, 4, 11, 9, 14];
const SHARED_VULNERABILITIES = [2, 3, 2, 5, 4, 6];
const SHARED_PACKAGES = [1, 2, 1, 3, 2, 4];

/**
 * Mock `global_statistics` payload for the last 6 months ending at `now`, in the same
 * shape the LWLP-6369 endpoint will return (1-12 `month`, no year).
 */
export const getMockBeaconGlobalStatistics = (now = new Date()): BeaconGlobalStatistics => {
  const months = Array.from(
    { length: MOCK_MONTH_COUNT },
    (_, i) =>
      new Date(now.getFullYear(), now.getMonth() - (MOCK_MONTH_COUNT - 1 - i), 1).getMonth() + 1,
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
