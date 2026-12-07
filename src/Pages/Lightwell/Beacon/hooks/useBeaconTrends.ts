import { useMemo } from 'react';

import { useBeaconGlobalStatisticsQuery } from 'services/Lightwell/BeaconQueries';

import { buildBeaconTrends, type BeaconTrends } from '../trends';

/**
 * Beacon submission trends for a customer: the `global_statistics` response (LWLP-6369),
 * mapped to chart series. `data` is undefined while loading and when the request fails, so
 * callers treat "no data" and "no history" the same way and show no entry point. That is
 * intentional: the trends link is secondary, and the query raises the error toast on failure.
 */
export function useBeaconTrends(customerId?: string): { data: BeaconTrends | undefined } {
  const { data: statistics } = useBeaconGlobalStatisticsQuery(customerId);
  const data = useMemo(
    () => (statistics ? buildBeaconTrends(statistics) : undefined),
    [statistics],
  );
  return { data };
}
