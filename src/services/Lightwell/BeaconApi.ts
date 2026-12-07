import axios from 'axios';

import { objectToUrlParams } from 'helpers';
import {
  BEACON_WORKFLOW,
  type Severity,
  type Status,
  type Vulnerability,
} from 'Pages/Lightwell/Beacon/types';
import { LIGHTWELL_BEACON_USE_MOCK } from 'Pages/Lightwell/constants';
import { getMockBeaconGlobalStatistics } from 'Pages/Lightwell/mockBeaconGlobalStatistics';
import { mockVulnerabilities } from 'Pages/Lightwell/mockVulnerabilities';
import type { Meta, SortDirection } from './types';
import {
  getAddressedPackageIds,
  packageIdentity,
} from 'Pages/Lightwell/Beacon/utils/addressedPackages';
import { summarizePackages } from 'Pages/Lightwell/Beacon/utils/summarizePackages';

export const VULNERABILITIES_PATH = '/api/content-sources/v1/lightwell/beacon/vulnerabilities/';
const STATUS_PATH = '/api/content-sources/v1/lightwell/beacon/status/';
const TICKET_IDS_PATH =
  '/api/content-sources/v1/lightwell/beacon/vulnerabilities/ltwlsupt-ticket-ids/';
const GLOBAL_STATISTICS_PATH = '/api/content-sources/v1/lightwell/beacon/global_statistics/';
const PAGE_SIZE = 200;
const MIN_SEARCH_LENGTH = 2;

function normalizeSearch(search?: string): string | undefined {
  const trimmed = search?.trim() ?? '';
  return trimmed.length >= MIN_SEARCH_LENGTH ? trimmed : undefined;
}

export type BeaconVulnerabilityFlag = 'duplicate';

export type BeaconVulnerabilityFilters = {
  severities?: Severity[];
  statuses?: Status[];
  ltwlsuptTicketIds?: string[];
  flags?: BeaconVulnerabilityFlag[];
  search?: string;
};

export type BeaconPagination = Pick<Meta, 'limit' | 'offset'>;

/** Table column key → API `sort_by` field. Only columns listed here are sortable. */
export const BEACON_SORT_FIELDS = {
  lastUpdated: 'last_updated',
  age: 'submitted_date',
  cvss: 'cvss',
  severity: 'severity',
  status: 'status',
  vulnerabilityId: 'vulnerability_id',
} as const;

/** Fields the Beacon vulnerabilities API can sort by. */
export type BeaconSortBy = (typeof BEACON_SORT_FIELDS)[keyof typeof BEACON_SORT_FIELDS];

export type BeaconSort = { sortBy: BeaconSortBy; direction: SortDirection };

export type BeaconVulnerabilityMeta = {
  count: number;
  criticalCount: number;
  statusCounts: Record<string, number>;
};

export type BeaconData = {
  vulnerabilities: Vulnerability[];
  meta: BeaconVulnerabilityMeta;
};

export type LightwellVulnerabilityResponse = {
  uuid: string;
  vulnerability_id: string;
  vulnerability_key?: string;
  purl?: string;
  component_name: string;
  package: string;
  component_version: string;
  published_versions: string[];
  title?: string;
  cwe?: string;
  description?: string;
  severity: string;
  cvss?: number;
  cvss_vector?: string;
  exploit_tested: boolean;
  reproducer_included: boolean;
  customer_priority?: string;
  status: string;
  resolution_reason?: string;
  on_hold_reasons?: string[];
  ecosystem?: string;
  submitted_date: string;
  last_updated: string;
  age_days: number;
  duplicate: boolean;
  duplicate_of?: string;
  duplicate_of_status?: string;
  ltwlsupt_ticket_ids: string[];
};

export type LightwellVulnerabilityCollectionResponse = {
  data: LightwellVulnerabilityResponse[];
  meta: Meta & {
    critical_count: number;
    status_counts: Record<string, number>;
  };
};

function formatDate(value: string): string {
  const [datePart] = value.split('T');
  const [year, month, day] = datePart.split('-');
  if (!year || !month || !day) {
    return datePart;
  }
  return `${month}-${day}-${year}`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const [datePart, timePart = ''] = value.replace('T', ' ').split(' ');
    const [year, month, day] = datePart.split('-');
    if (!year || !month || !day) {
      return value.replace('T', ' ').slice(0, 16);
    }
    return `${month}-${day}-${year} ${timePart.slice(0, 5)}`.trim();
  }

  const pad = (part: number) => part.toString().padStart(2, '0');
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * The API sends On Hold reasons as final customer-facing text, already in display order.
 * Only tidy them: trim, drop blanks, and remove repeats (the first one wins). Returns
 * undefined when nothing is left, so a row without reasons looks the same as before.
 */
function normalizeOnHoldReasons(reasons?: string[]): string[] | undefined {
  if (!Array.isArray(reasons)) {
    return undefined;
  }

  const cleaned = [
    ...new Set(
      reasons
        .filter((reason): reason is string => typeof reason === 'string')
        .map((reason) => reason.trim())
        .filter(Boolean),
    ),
  ];

  return cleaned.length > 0 ? cleaned : undefined;
}

export function mapLightwellVulnerability(
  vulnerability: LightwellVulnerabilityResponse,
): Vulnerability {
  const ticketIds = vulnerability.ltwlsupt_ticket_ids ?? [];
  const status = vulnerability.status as Status;

  return {
    uuid: vulnerability.uuid,
    vulnerabilityId: vulnerability.vulnerability_id,
    vulnerabilityKey: vulnerability.vulnerability_key?.trim() ?? '',
    purl: vulnerability.purl ?? '',
    componentName: vulnerability.component_name,
    componentVersion: vulnerability.component_version,
    publishedVersions: vulnerability.published_versions ?? [],
    title: vulnerability.title ?? '',
    cwe: vulnerability.cwe ?? '',
    description: vulnerability.description ?? '',
    severity: vulnerability.severity as Severity,
    cvss: vulnerability.cvss ?? 0,
    cvssVector: vulnerability.cvss_vector,
    exploitTested: vulnerability.exploit_tested,
    reproducerIncluded: vulnerability.reproducer_included,
    customerPriority: vulnerability.customer_priority as Vulnerability['customerPriority'],
    status,
    resolutionReason: vulnerability.resolution_reason?.trim() || undefined,
    onHoldReasons: normalizeOnHoldReasons(vulnerability.on_hold_reasons),
    ecosystem: vulnerability.ecosystem ?? '',
    submittedDate: formatDate(vulnerability.submitted_date),
    lastUpdated: formatDateTime(vulnerability.last_updated),
    ageDays: vulnerability.age_days,
    duplicate: vulnerability.duplicate,
    duplicateOf: vulnerability.duplicate_of?.trim() || undefined,
    duplicateOfStatus: vulnerability.duplicate_of_status?.trim() || undefined,
    ltwlsupt_ticket_ids: ticketIds,
    ltwlsupt_ticket_id: ticketIds[0],
  };
}

export function mapCollectionMeta(
  meta: Pick<
    LightwellVulnerabilityCollectionResponse['meta'],
    'count' | 'critical_count' | 'status_counts'
  >,
): BeaconVulnerabilityMeta {
  return {
    count: meta.count,
    criticalCount: meta.critical_count,
    statusCounts: meta.status_counts ?? {},
  };
}

export function buildVulnerabilityQueryParams(
  customerId: string,
  filters?: BeaconVulnerabilityFilters,
  pagination?: { limit: number; offset: number },
  sort?: BeaconSort,
): Record<string, string> {
  const params: Record<string, string> = {
    customer_id: customerId,
    limit: (pagination?.limit ?? PAGE_SIZE).toString(),
    offset: (pagination?.offset ?? 0).toString(),
  };

  if (filters?.severities?.length) {
    params.severity = filters.severities.join(',');
  }
  if (filters?.statuses?.length) {
    params.status = filters.statuses.join(',');
  }
  if (filters?.ltwlsuptTicketIds?.length) {
    params.ltwlsupt_ticket_id = filters.ltwlsuptTicketIds.join(',');
  }
  if (filters?.flags?.length) {
    params.flag = filters.flags.join(',');
  }
  const search = normalizeSearch(filters?.search);
  if (search) {
    params.search = search;
  }
  if (sort) {
    params.sort_by = `${sort.sortBy}:${sort.direction}`;
  }

  return params;
}

function matchesMockFlags(vulnerability: Vulnerability, flags: BeaconVulnerabilityFlag[]): boolean {
  return flags.includes('duplicate') && vulnerability.duplicate;
}

function filterMockVulnerabilities(
  vulnerabilities: Vulnerability[],
  filters?: BeaconVulnerabilityFilters,
): Vulnerability[] {
  return vulnerabilities.filter((vulnerability) => {
    if (filters?.severities?.length && !filters.severities.includes(vulnerability.severity)) {
      return false;
    }
    if (filters?.statuses?.length && !filters.statuses.includes(vulnerability.status)) {
      return false;
    }
    if (filters?.ltwlsuptTicketIds?.length) {
      const ticketIds = vulnerability.ltwlsupt_ticket_ids?.length
        ? vulnerability.ltwlsupt_ticket_ids
        : vulnerability.ltwlsupt_ticket_id
          ? [vulnerability.ltwlsupt_ticket_id]
          : [];
      if (!ticketIds.some((ticketId) => filters.ltwlsuptTicketIds?.includes(ticketId))) {
        return false;
      }
    }
    if (filters?.flags?.length && !matchesMockFlags(vulnerability, filters.flags)) {
      return false;
    }
    const search = normalizeSearch(filters?.search);
    if (search) {
      const query = search.toLowerCase();
      if (
        !vulnerability.vulnerabilityId.toLowerCase().includes(query) &&
        !vulnerability.vulnerabilityKey.toLowerCase().includes(query) &&
        !vulnerability.componentName.toLowerCase().includes(query) &&
        !vulnerability.title.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    return true;
  });
}

function computeMockMeta(vulnerabilities: Vulnerability[]): BeaconVulnerabilityMeta {
  const statusCounts: Record<string, number> = {};

  for (const vulnerability of vulnerabilities) {
    statusCounts[vulnerability.status] = (statusCounts[vulnerability.status] ?? 0) + 1;
  }

  return {
    count: vulnerabilities.length,
    criticalCount: vulnerabilities.filter((v) => v.severity === 'Critical').length,
    statusCounts,
  };
}

const MOCK_CUSTOMER_BATCHES: Record<string, string> = {
  'CID-01': 'batch-1',
  'CID-214': 'batch-2',
};

type LightwellLtwlsuptTicketIdsResponse = {
  data: string[];
};

export type LightwellBeaconStatusResponse = {
  last_processed_at?: string;
};

export const getBeaconStatus = async (): Promise<string | null> => {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    return formatDateTime(new Date().toISOString());
  }

  const { data } = await axios.get<LightwellBeaconStatusResponse>(STATUS_PATH);
  if (!data.last_processed_at) {
    return null;
  }

  return formatDateTime(data.last_processed_at);
};

function mockTicketIdsForCustomer(customerId: string): string[] {
  const batchId = MOCK_CUSTOMER_BATCHES[customerId];
  if (!batchId) {
    return [];
  }

  return [
    ...new Set(
      mockVulnerabilities
        .filter((vulnerability) => vulnerability.ltwlsupt_ticket_id === batchId)
        .flatMap((vulnerability) =>
          vulnerability.ltwlsupt_ticket_ids?.length
            ? vulnerability.ltwlsupt_ticket_ids
            : vulnerability.ltwlsupt_ticket_id
              ? [vulnerability.ltwlsupt_ticket_id]
              : [],
        ),
    ),
  ].sort();
}

export const getLtwlsuptTicketIds = async (customerId: string): Promise<string[]> => {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    return mockTicketIdsForCustomer(customerId);
  }

  const { data } = await axios.get<LightwellLtwlsuptTicketIdsResponse>(
    `${TICKET_IDS_PATH}?${objectToUrlParams({ customer_id: customerId })}`,
  );

  return data.data ?? [];
};

/** One month of shipped vulnerabilities (fixes) for the whole Lightwell Network and the CID. */
export type LightwellBeaconTotalVulnerabilityMonth = {
  /** Calendar month, 1-12. No year: the API returns the trailing 12 months. */
  month: number;
  /** Non-duplicate vulnerabilities shipped to the Lightwell Network. Includes `cid_count`. */
  global_count: number;
  /** Those linked to the requested CID. */
  cid_count: number;
};

/** One month of a count that is already scoped to the requested CID. */
export type LightwellBeaconGlobalStatisticsMonth = {
  month: number;
  cid_count: number;
};

/**
 * `GET /lightwell/beacon/global_statistics/?cid=` (LWLP-6369). Each series is the trailing
 * 12 UTC calendar months, oldest first, zero-filled, with per-month (not cumulative) counts.
 * A CID the user may not see gets three empty arrays, not an error.
 */
export type LightwellBeaconGlobalStatisticsResponse = {
  total_vulnerabilities: LightwellBeaconTotalVulnerabilityMonth[];
  shared_vulnerabilities: LightwellBeaconGlobalStatisticsMonth[];
  shared_packages: LightwellBeaconGlobalStatisticsMonth[];
};

export const getBeaconGlobalStatistics = async (
  customerId: string,
  signal?: AbortSignal,
): Promise<LightwellBeaconGlobalStatisticsResponse> => {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    return getMockBeaconGlobalStatistics();
  }

  // The parameter is `cid` here, not `customer_id` as on the other Beacon endpoints.
  const { data } = await axios.get<Partial<LightwellBeaconGlobalStatisticsResponse>>(
    `${GLOBAL_STATISTICS_PATH}?${objectToUrlParams({ cid: customerId })}`,
    { signal },
  );

  // A missing series reads as "no data" (the same as a CID the user cannot see), so a partial
  // body hides the trends link instead of throwing while the page renders.
  return {
    total_vulnerabilities: data?.total_vulnerabilities ?? [],
    shared_vulnerabilities: data?.shared_vulnerabilities ?? [],
    shared_packages: data?.shared_packages ?? [],
  };
};

export const getVulnerabilities = async (
  customerId: string,
  filters?: BeaconVulnerabilityFilters,
  pagination?: BeaconPagination,
  sort?: BeaconSort,
): Promise<BeaconData> => {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    const batchId = MOCK_CUSTOMER_BATCHES[customerId];
    if (!batchId) {
      return {
        vulnerabilities: [],
        meta: computeMockMeta([]),
      };
    }

    const customerVulnerabilities = mockVulnerabilities.filter(
      (v) => v.ltwlsupt_ticket_id === batchId,
    );
    const filteredVulnerabilities = filterMockVulnerabilities(customerVulnerabilities, filters);
    const paginatedVulnerabilities = pagination
      ? filteredVulnerabilities.slice(pagination.offset, pagination.offset + pagination.limit)
      : filteredVulnerabilities;

    return {
      vulnerabilities: paginatedVulnerabilities,
      meta: computeMockMeta(filteredVulnerabilities),
    };
  }

  if (pagination) {
    const { data } = await axios.get<LightwellVulnerabilityCollectionResponse>(
      `${VULNERABILITIES_PATH}?${objectToUrlParams(
        buildVulnerabilityQueryParams(customerId, filters, pagination, sort),
      )}`,
    );

    return {
      vulnerabilities: data.data.map(mapLightwellVulnerability),
      meta: mapCollectionMeta(data.meta),
    };
  }

  const vulnerabilities: Vulnerability[] = [];
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;
  let meta: BeaconVulnerabilityMeta = {
    count: 0,
    criticalCount: 0,
    statusCounts: {},
  };

  while (offset < total) {
    const { data } = await axios.get<LightwellVulnerabilityCollectionResponse>(
      `${VULNERABILITIES_PATH}?${objectToUrlParams(
        buildVulnerabilityQueryParams(
          customerId,
          filters,
          {
            limit: PAGE_SIZE,
            offset,
          },
          sort,
        ),
      )}`,
    );

    vulnerabilities.push(...data.data.map(mapLightwellVulnerability));
    meta = mapCollectionMeta(data.meta);
    total = data.meta.count;
    offset += data.data.length;

    if (data.data.length === 0) {
      break;
    }
  }

  return {
    vulnerabilities,
    meta,
  };
};

const PACKAGES_PATH = '/api/content-sources/v1/lightwell/beacon/packages/';

export type BeaconPackageIdentity = Pick<
  Vulnerability,
  'ecosystem' | 'componentName' | 'componentVersion'
>;
type PackageSummary = {
  vulnerabilityCount: number;
  highestSeverity?: Severity;
  statusCounts: Record<string, number>;
  highestPublishedVersion?: string;
};

export type BeaconPackage = BeaconPackageIdentity &
  PackageSummary & {
    severityCounts: Record<string, number>;
  };

export type BeaconPackageVulnerability = Pick<
  Vulnerability,
  | 'uuid'
  | 'vulnerabilityId'
  | 'title'
  | 'severity'
  | 'cvss'
  | 'status'
  | 'lastUpdated'
  | 'resolutionReason'
  | 'onHoldReasons'
  | 'duplicate'
  | 'duplicateOf'
  | 'duplicateOfStatus'
  | 'publishedVersions'
>;

type PackageSummaryResponse = {
  vulnerability_count: number;
  highest_severity: string | null;
  status_counts: Record<string, number>;
  highest_published_version: string | null;
};

type PackageListResponse = {
  data: (PackageSummaryResponse & {
    ecosystem: string;
    component_name: string;
    component_version: string;
    severity_counts: Record<string, number>;
  })[];
  meta: Meta & { vulnerability_summary: Parameters<typeof mapCollectionMeta>[0] };
};

type PackageDetailResponse = {
  data: (Pick<
    LightwellVulnerabilityResponse,
    | 'uuid'
    | 'vulnerability_id'
    | 'title'
    | 'severity'
    | 'cvss'
    | 'status'
    | 'last_updated'
    | 'resolution_reason'
    | 'on_hold_reasons'
    | 'duplicate_of'
    | 'duplicate_of_status'
    | 'published_versions'
  > & { duplicate?: boolean })[];
  meta: Meta & PackageSummaryResponse;
};

function mapPackageSummary(summary: PackageSummaryResponse): PackageSummary {
  return {
    vulnerabilityCount: summary.vulnerability_count,
    highestSeverity: summary.highest_severity ? (summary.highest_severity as Severity) : undefined,
    statusCounts: summary.status_counts,
    highestPublishedVersion: summary.highest_published_version ?? undefined,
  };
}

export async function getBeaconPackages(
  customerId: string,
  filters: BeaconVulnerabilityFilters | undefined,
  pagination: BeaconPagination,
  allAddressed: boolean,
  signal?: AbortSignal,
) {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    const { vulnerabilities } = await getVulnerabilities(customerId);
    const eligible = allAddressed ? getAddressedPackageIds(vulnerabilities) : undefined;
    const packages = summarizePackages(
      filterMockVulnerabilities(vulnerabilities, filters).filter(
        (v) => !eligible || eligible.has(packageIdentity(v)),
      ),
    );
    const summary = packages.reduce<BeaconVulnerabilityMeta>(
      (total, pkg) => {
        total.count += pkg.vulnerabilityCount;
        total.criticalCount += pkg.severityCounts.critical;
        for (const [status, count] of Object.entries(pkg.statusCounts)) {
          total.statusCounts[status] = (total.statusCounts[status] ?? 0) + count;
        }
        return total;
      },
      { count: 0, criticalCount: 0, statusCounts: {} },
    );
    return {
      packages: packages.slice(pagination.offset, pagination.offset + pagination.limit),
      count: packages.length,
      summary,
    };
  }

  const params = new URLSearchParams(
    buildVulnerabilityQueryParams(customerId, filters, pagination),
  );
  if (allAddressed) params.set('all_addressed', 'true');
  const { data } = await axios.get<PackageListResponse>(`${PACKAGES_PATH}?${params}`, { signal });
  return {
    packages: data.data.map((pkg): BeaconPackage => ({
      ...mapPackageSummary(pkg),
      ecosystem: pkg.ecosystem,
      componentName: pkg.component_name,
      componentVersion: pkg.component_version,
      severityCounts: {
        critical: pkg.severity_counts.Critical,
        important: pkg.severity_counts.Important,
        moderate: pkg.severity_counts.Moderate,
        low: pkg.severity_counts.Low,
      },
    })),
    count: data.meta.count,
    summary: mapCollectionMeta(data.meta.vulnerability_summary),
  };
}

export async function getBeaconPackageVulnerabilities(
  customerId: string,
  pkg: BeaconPackageIdentity,
  pagination: BeaconPagination,
  signal?: AbortSignal,
) {
  if (LIGHTWELL_BEACON_USE_MOCK) {
    const { vulnerabilities } = await getVulnerabilities(customerId);
    const identity = packageIdentity(pkg);
    const order = [
      ...BEACON_WORKFLOW.statuses,
      BEACON_WORKFLOW.onHold,
      BEACON_WORKFLOW.unremediated,
    ];
    const records = vulnerabilities
      .filter((v) => packageIdentity(v) === identity)
      .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
    return {
      vulnerabilities: records.slice(pagination.offset, pagination.offset + pagination.limit),
      count: records.length,
      summary: summarizePackages(records)[0],
    };
  }

  const params = new URLSearchParams({
    ...buildVulnerabilityQueryParams(customerId, undefined, pagination),
    ecosystem: pkg.ecosystem,
    component_name: pkg.componentName,
    component_version: pkg.componentVersion,
  });
  const { data } = await axios.get<PackageDetailResponse>(
    `${PACKAGES_PATH}vulnerabilities/?${params}`,
    { signal },
  );
  return {
    vulnerabilities: data.data.map((v): BeaconPackageVulnerability => ({
      uuid: v.uuid,
      vulnerabilityId: v.vulnerability_id,
      title: v.title ?? '',
      severity: v.severity as Severity,
      cvss: v.cvss ?? 0,
      status: v.status as Status,
      lastUpdated: formatDateTime(v.last_updated),
      resolutionReason: v.resolution_reason?.trim() || undefined,
      onHoldReasons: normalizeOnHoldReasons(v.on_hold_reasons),
      duplicate: v.duplicate ?? false,
      duplicateOf: v.duplicate_of?.trim() || undefined,
      duplicateOfStatus: v.duplicate_of_status?.trim() || undefined,
      publishedVersions: v.published_versions ?? [],
    })),
    count: data.meta.count,
    summary: mapPackageSummary(data.meta),
  };
}
