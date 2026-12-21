import axios from 'axios';
import { objectToUrlParams } from 'helpers';
import type { Links, Meta } from './types';

export type EcosystemCoverageSummary = {
  ecosystem: string;
  supported: boolean;
  exact_matches: number;
  partial_matches: number;
  unmatched: number;
  total: number;
};

// Package counts for one ecosystem. Lens uses these for the summary, charts, and PDF.
// A different major (major_higher, major_lower), none, and no_coverage roll into no match.
export type EcosystemCoverageCounts = {
  ecosystem: string;
  exact?: number;
  major?: number;
  minor?: number;
  patch?: number;
  major_higher?: number;
  major_lower?: number;
  // Name is in the catalog and no closer component agrees.
  none?: number;
  no_coverage?: number;
};

// Share of one ecosystem's packages in each catalog relationship. Values are 0–100.
export type EcosystemCoveragePercentages = {
  ecosystem: string;
  exact?: number;
  major?: number;
  minor?: number;
  patch?: number;
  major_higher?: number;
  major_lower?: number;
  // Name is in the catalog and no closer component agrees.
  none?: number;
  no_coverage?: number;
};

export type CoverageMatchStatus = 'exact' | 'partial' | 'none';

export type CoverageMatchSegment =
  'major' | 'minor' | 'patch' | 'major-higher' | 'major-lower' | 'none';

// Count of CVEs fixed in remediated repos, bucketed by severity.
export type CveCount = {
  critical: number;
  important: number;
  moderate: number;
  low: number;
};

// Min/max CVSS severity scores across a package's CVEs.
export type CveRange = {
  low: number;
  high: number;
};

export type CoverageReportPackage = {
  name: string;
  version: string;
  ecosystem: string;
  covered: boolean;
  match_status: CoverageMatchStatus;
  match_segment?: CoverageMatchSegment;
  // Catalog versions of this package. Empty when the name is not in the catalog.
  lightwell_versions?: string[];
  // Smallest catalog version above this package. Empty when none exists.
  nearest_higher_version?: string;
  cve_count: CveCount;
  // Omitted by the backend when the package has no CVEs.
  cve_range?: CveRange;
};

export type CoverageReportPackagesListResponse = {
  data: CoverageReportPackage[];
  links: Links;
  meta: Meta;
};

export type CoverageReportPackageFilters = {
  search?: string;
  match_status?: string[];
  // exact, patch, minor, major, none — the Lens display buckets.
  match_view?: string[];
  ecosystem?: string[];
  cve_severities?: string[];
};

type CoverageReportBase = {
  uuid: string;
  created_at: string;
  input_format?: string;
  analysis_task_uuid?: string;
  // Uploaded manifest filename; absent on reports created before the backend persisted it.
  filename?: string;
};

type PendingCoverageReport = CoverageReportBase & {
  status: 'pending';
};

export type CompletedCoverageReport = CoverageReportBase & {
  status: 'completed';
  session?: Pick<
    CoverageReportSessionResponse,
    | 'uuid'
    | 'display_name'
    | 'tracking_status'
    | 'initial_report_uuid'
    | 'initial_covered_count'
    | 'created_at'
  >;
  // Parser entries skipped due to invalid input; absent on older backends.
  skipped_entries?: number;
  exact_matches: number;
  partial_matches: number;
  unmatched: number;
  total: number;
  covered_count: number;
  ecosystem_coverage_summary: EcosystemCoverageSummary[];
  ecosystem_coverage_counts?: EcosystemCoverageCounts[];
  ecosystem_coverage_percentages?: EcosystemCoveragePercentages[];
  cve_summary: CveCount;
  completed_at: string;
};

type FailedCoverageReport = CoverageReportBase & {
  status: 'failed';
  analysis_task_error?: string;
};

export type CoverageReportResponse =
  PendingCoverageReport | CompletedCoverageReport | FailedCoverageReport;

export type CoverageReportsListResponse = {
  data: CoverageReportResponse[];
  links: Links;
  meta: Meta;
};

export type TrackingStatus = 'active' | 'disabled' | 'pending';

export type CoverageReportSessionResponse<S extends TrackingStatus = TrackingStatus> = {
  uuid: string;
  display_name: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  initial_report_uuid?: string | null;
  initial_covered_count: number | null;
  last_analyzed_at: string | null;
} & (S extends 'active'
  ? { tracking_status: S; last_report_uuid: string; last_report: CompletedCoverageReport }
  : { tracking_status: S; last_report_uuid: string | null; last_report?: CompletedCoverageReport });

export type UpdateCoverageReportSessionRequest = {
  display_name?: string;
  tracking_enabled?: false;
};

export type CoverageReportSessionsListResponse<S extends TrackingStatus = TrackingStatus> = {
  data: CoverageReportSessionResponse<S>[];
  links: Links;
  meta: Meta;
};

export const createCoverageReport = async ({
  file,
  catalog_source,
  tracking_requested,
}: {
  file: File;
  catalog_source?: string;
  tracking_requested?: boolean;
}): Promise<CoverageReportResponse> => {
  const formData = new FormData();
  formData.append('file', file);
  if (tracking_requested !== undefined) {
    formData.append('tracking_requested', String(tracking_requested));
  }
  if (catalog_source) {
    formData.append('catalog_source', catalog_source);
  }

  const { data } = await axios.post<CoverageReportResponse>(
    '/api/content-sources/v1/coverage_reports/',
    formData,
  );
  return data;
};

export const getCoverageReport = async (uuid: string): Promise<CoverageReportResponse> => {
  const { data } = await axios.get<CoverageReportResponse>(
    `/api/content-sources/v1/coverage_reports/${encodeURIComponent(uuid)}`,
  );
  return data;
};

export const getCoverageReports = async (
  page: number,
  limit: number,
): Promise<CoverageReportsListResponse> => {
  const { data } = await axios.get<CoverageReportsListResponse>(
    `/api/content-sources/v1/coverage_reports/?${objectToUrlParams({
      offset: ((page - 1) * limit).toString(),
      limit: limit.toString(),
    })}`,
  );
  return data;
};

export const getCoverageReportSessions = async <S extends TrackingStatus>(
  page: number,
  limit: number,
  trackingStatus: S,
  search = '',
): Promise<CoverageReportSessionsListResponse<S>> => {
  const params = new URLSearchParams({
    offset: String((page - 1) * limit),
    limit: String(limit),
    tracking_status: trackingStatus,
  });
  if (search) params.set('search', search);
  const { data } = await axios.get<CoverageReportSessionsListResponse<S>>(
    `/api/content-sources/v1/coverage_report_sessions/?${params}`,
  );
  return data;
};

export const updateCoverageReportSession = async (
  uuid: string,
  patch: UpdateCoverageReportSessionRequest,
): Promise<void> => {
  await axios.patch(
    `/api/content-sources/v1/coverage_report_sessions/${encodeURIComponent(uuid)}`,
    patch,
  );
};

export const getCoverageReportPackages = async (
  uuid: string,
  page: number,
  limit: number,
  filters: CoverageReportPackageFilters = {},
): Promise<CoverageReportPackagesListResponse> => {
  const { data } = await axios.get<CoverageReportPackagesListResponse>(
    `/api/content-sources/v1/coverage_reports/${encodeURIComponent(uuid)}/packages?${objectToUrlParams(
      {
        offset: ((page - 1) * limit).toString(),
        limit: limit.toString(),
        search: filters.search,
        match_status: filters.match_status?.join(','),
        match_view: filters.match_view?.join(','),
        // objectToUrlParams does not escape #, so ecosystem=C# never reached the backend
        ecosystem: filters.ecosystem?.map(encodeURIComponent).join(','),
        cve_severities: filters.cve_severities?.join(','),
      },
    )}`,
  );
  return data;
};
