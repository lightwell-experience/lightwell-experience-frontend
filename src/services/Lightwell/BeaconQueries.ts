import { useQuery } from '@tanstack/react-query';
import { packageIdentity } from 'Pages/Lightwell/Beacon/utils/addressedPackages';

import {
  getBeaconGlobalStatistics,
  getBeaconStatus,
  getBeaconPackages,
  getBeaconPackageVulnerabilities,
  type BeaconPackageIdentity,
  getLtwlsuptTicketIds,
  getVulnerabilities,
  type BeaconData,
  type BeaconPagination,
  type BeaconSort,
  type BeaconVulnerabilityFilters,
} from './BeaconApi';

export const BEACON_VULNERABILITIES_KEY = 'BEACON_VULNERABILITIES_KEY';
export const BEACON_LTWLSUPT_TICKET_IDS_KEY = 'BEACON_LTWLSUPT_TICKET_IDS_KEY';
export const BEACON_STATUS_KEY = 'BEACON_STATUS_KEY';
export const BEACON_GLOBAL_STATISTICS_KEY = 'BEACON_GLOBAL_STATISTICS_KEY';

export type { BeaconData } from './BeaconApi';

/**
 * Lightwell Network monthly statistics for a customer: the query behind the Beacon trends
 * drawer. The backend aggregates 12 months per request, hence the 5-minute `staleTime`.
 */
export const useBeaconGlobalStatisticsQuery = (customerId?: string) =>
  useQuery({
    queryKey: [BEACON_GLOBAL_STATISTICS_KEY, customerId],
    queryFn: ({ signal }) => getBeaconGlobalStatistics(customerId!, signal),
    enabled: Boolean(customerId),
    staleTime: 5 * 60_000,
    meta: {
      title: 'Error loading Beacon trends',
      id: 'get-beacon-global-statistics-error',
    },
  });

export const useBeaconStatusQuery = () =>
  useQuery({
    queryKey: [BEACON_STATUS_KEY],
    queryFn: getBeaconStatus,
    staleTime: 20_000,
    meta: {
      title: 'Error loading beacon status',
      id: 'get-beacon-status-error',
    },
  });

export const useLtwlsuptTicketIdsQuery = (customerId?: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: [BEACON_LTWLSUPT_TICKET_IDS_KEY, customerId],
    queryFn: () => getLtwlsuptTicketIds(customerId!),
    staleTime: 20_000,
    enabled: options?.enabled ?? Boolean(customerId),
    meta: {
      title: 'Error loading support ticket IDs',
      id: 'get-beacon-ltwlsupt-ticket-ids-error',
    },
  });

export const useBeaconVulnerabilitiesQuery = (
  customerId?: string,
  filters?: BeaconVulnerabilityFilters,
  pagination?: BeaconPagination,
  sort?: BeaconSort,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: [BEACON_VULNERABILITIES_KEY, customerId, filters, pagination, sort],
    queryFn: async (): Promise<BeaconData> =>
      getVulnerabilities(customerId!, filters, pagination, sort),
    staleTime: 20_000,
    enabled: options?.enabled ?? Boolean(customerId),
    placeholderData: (previousData, previousQuery) => {
      if (!previousData || !previousQuery) {
        return undefined;
      }

      const previousCustomerId = previousQuery.queryKey[1];
      return previousCustomerId === customerId ? previousData : undefined;
    },
    meta: {
      title: 'Error loading beacon vulnerabilities',
      id: 'get-beacon-vulnerabilities-error',
    },
  });

export const useBeaconPackagesQuery = (
  customerId: string | undefined,
  filters: BeaconVulnerabilityFilters | undefined,
  pagination: BeaconPagination,
  allAddressed: boolean,
) =>
  useQuery({
    queryKey: ['BEACON_PACKAGES', customerId, filters, pagination, allAddressed],
    queryFn: ({ signal }) =>
      getBeaconPackages(customerId!, filters, pagination, allAddressed, signal),
    enabled: Boolean(customerId),
    staleTime: 20_000,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === customerId ? previousData : undefined,
    meta: {
      title: 'Error loading Beacon packages',
      id: 'get-beacon-packages-error',
    },
  });

export const useBeaconPackageVulnerabilitiesQuery = (
  customerId: string | undefined,
  pkg: BeaconPackageIdentity | undefined,
  pagination: BeaconPagination,
) => {
  const identity = pkg && packageIdentity(pkg);
  return useQuery({
    queryKey: ['BEACON_PACKAGE_VULNERABILITIES', customerId, identity, pagination],
    queryFn: ({ signal }) => getBeaconPackageVulnerabilities(customerId!, pkg!, pagination, signal),
    enabled: Boolean(customerId && pkg),
    staleTime: 20_000,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === customerId && previousQuery?.queryKey[2] === identity
        ? previousData
        : undefined,
    meta: {
      title: 'Error loading Beacon package vulnerabilities',
      id: 'get-beacon-package-vulnerabilities-error',
    },
  });
};
