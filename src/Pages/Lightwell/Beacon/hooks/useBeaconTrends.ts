import { useMemo } from 'react';

import { getMockBeaconGlobalStatistics } from 'Pages/Lightwell/mockBeaconGlobalStatistics';

import { buildBeaconTrends, type BeaconTrends } from '../trends';

/**
 * Beacon submission trends for a customer.
 *
 * MOCK until the `global_statistics` endpoint (LWLP-6369) exists: the body below builds a
 * payload in the endpoint's shape. Swap it for a `useQuery` that returns the same payload
 * through `buildBeaconTrends`. The return shape (`data` undefined until loaded) matches a
 * React Query result, so `Beacon.tsx` does not change.
 */
export function useBeaconTrends(customerId?: string): { data: BeaconTrends | undefined } {
  const data = useMemo(
    () => (customerId ? buildBeaconTrends(getMockBeaconGlobalStatistics()) : undefined),
    [customerId],
  );
  return { data };
}
