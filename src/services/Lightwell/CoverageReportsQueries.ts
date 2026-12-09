import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createCoverageReport,
  getCoverageReport,
  getCoverageReportPackages,
  getCoverageReportSessions,
  getCoverageReports,
  updateCoverageReportSession,
  type CoverageReportPackageFilters,
  type CoverageReportResponse,
  type TrackingStatus,
  type UpdateCoverageReportSessionRequest,
} from './CoverageReportsApi';

export const COVERAGE_REPORT_KEY = 'COVERAGE_REPORT_KEY';
export const COVERAGE_REPORT_PACKAGES_KEY = 'COVERAGE_REPORT_PACKAGES_KEY';
export const COVERAGE_REPORTS_KEY = 'COVERAGE_REPORTS_KEY';
export const COVERAGE_REPORT_SESSIONS_KEY = 'COVERAGE_REPORT_SESSIONS_KEY';

const COVERAGE_REPORT_POLLING_TIME = 5000;

export const useCoverageReportQuery = (uuid: string, polling = false, enabled = true) =>
  useQuery({
    queryKey: [COVERAGE_REPORT_KEY, uuid],
    queryFn: () => getCoverageReport(uuid),
    enabled: enabled && !!uuid,
    retry: false, // Surface errors immediately on the progress card
    refetchInterval: polling ? COVERAGE_REPORT_POLLING_TIME : undefined,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: polling,
    meta: {
      title: 'Error loading coverage report',
      id: 'get-coverage-report-error',
    },
  });

export const useCoverageReportPackagesQuery = (
  uuid: string,
  page: number,
  limit: number,
  filters?: CoverageReportPackageFilters,
  enabled = true,
) =>
  useQuery({
    queryKey: [COVERAGE_REPORT_PACKAGES_KEY, uuid, page, limit, filters],
    queryFn: () => getCoverageReportPackages(uuid, page, limit, filters),
    placeholderData: keepPreviousData,
    staleTime: 60000,
    enabled: enabled && !!uuid,
    meta: {
      title: 'Error loading coverage report packages',
      id: 'get-coverage-report-packages-error',
    },
  });

export const useCoverageReportsQuery = (page: number, limit: number, enabled = true) =>
  useQuery({
    queryKey: [COVERAGE_REPORTS_KEY, page, limit],
    queryFn: () => getCoverageReports(page, limit),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
    staleTime: 60000,
    meta: {
      title: 'Error loading coverage reports',
      id: 'list-coverage-reports-error',
    },
  });

export const useCoverageReportSessionsQuery = <S extends TrackingStatus>(
  page: number,
  limit: number,
  trackingStatus: S,
  search: string,
  enabled = true,
) =>
  useQuery({
    queryKey: [COVERAGE_REPORT_SESSIONS_KEY, page, limit, trackingStatus, search],
    queryFn: () => getCoverageReportSessions(page, limit, trackingStatus, search),
    enabled,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
    staleTime: 60000,
    meta: {
      title: 'Error loading coverage report sessions',
      id: 'list-coverage-report-sessions-error',
    },
  });

// Errors are handled inline by the calling component (TrackedFilesTable)
export const useUpdateCoverageReportSessionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ uuid, ...patch }: UpdateCoverageReportSessionRequest & { uuid: string }) =>
      updateCoverageReportSession(uuid, patch),
    onSuccess: (_, { uuid, tracking_enabled, display_name }) => {
      queryClient.setQueriesData<CoverageReportResponse>(
        { queryKey: [COVERAGE_REPORT_KEY] },
        (report) => {
          if (report?.status !== 'completed' || report.session?.uuid !== uuid) return report;
          return {
            ...report,
            session: {
              ...report.session,
              display_name: display_name ?? report.session.display_name,
              tracking_status:
                tracking_enabled === false ? 'disabled' : report.session.tracking_status,
            },
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: [COVERAGE_REPORT_SESSIONS_KEY] });
    },
  });
};

// Errors are handled inline by the calling hooks (useManifestUpload, useCoverageReport)
export const useCreateCoverageReportMutation = () =>
  useMutation({
    mutationFn: createCoverageReport,
  });
