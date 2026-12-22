import type {
  CompletedCoverageReport,
  CoverageReportsListResponse,
  CoverageReportSessionResponse,
  CoverageReportSessionsListResponse,
  UpdateCoverageReportSessionRequest,
} from 'services/Lightwell/CoverageReportsApi';
import type { ManifestUploadCardProps } from './Lens/components/ManifestUploadCard';

const mockReportUuid = (index: number) =>
  `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;

export const MOCK_REPORT: CompletedCoverageReport = {
  uuid: mockReportUuid(0),
  status: 'completed',
  created_at: '2026-08-18T00:00:00Z',
  completed_at: '2026-08-18T00:00:01Z',
  total: 1830,
  skipped_entries: 3,
  exact_matches: 1100,
  partial_matches: 270,
  unmatched: 460,
  covered_count: 1370,
  cve_summary: { critical: 23, important: 76, moderate: 27, low: 15 },
  ecosystem_coverage_summary: [
    {
      ecosystem: 'Python',
      supported: true,
      total: 400,
      exact_matches: 270,
      partial_matches: 70,
      unmatched: 60,
    },
    {
      ecosystem: 'Java',
      supported: true,
      total: 650,
      exact_matches: 450,
      partial_matches: 110,
      unmatched: 90,
    },
    {
      ecosystem: 'Go',
      supported: false,
      total: 150,
      exact_matches: 0,
      partial_matches: 0,
      unmatched: 150,
    },
    {
      ecosystem: 'C#',
      supported: false,
      total: 50,
      exact_matches: 0,
      partial_matches: 0,
      unmatched: 50,
    },
    {
      ecosystem: 'Rust',
      supported: false,
      total: 30,
      exact_matches: 0,
      partial_matches: 0,
      unmatched: 30,
    },
    {
      ecosystem: 'JavaScript',
      supported: true,
      total: 550,
      exact_matches: 380,
      partial_matches: 90,
      unmatched: 80,
    },
  ],
  ecosystem_coverage_counts: [
    { ecosystem: 'Python', exact: 270, patch: 70, no_coverage: 60 },
    { ecosystem: 'Java', exact: 450, patch: 60, minor: 50, no_coverage: 90 },
    { ecosystem: 'Go', no_coverage: 150 },
    { ecosystem: 'C#', no_coverage: 50 },
    { ecosystem: 'Rust', no_coverage: 30 },
    { ecosystem: 'JavaScript', exact: 380, major: 90, no_coverage: 80 },
  ],
};

const mockUploadProps: ManifestUploadCardProps = {
  file: undefined,
  fileError: undefined,
  processError: undefined,
  step: 'select',
  reportUUID: '',
  onDropAccepted: () => undefined,
  onAnalyze: () => undefined,
  onRetry: () => undefined,
};

export const MOCK_UPLOAD = {
  uploadProps: mockUploadProps,
};

export const MOCK_REPORT_VIEW = {
  filename: 'Vuln-Report_2026-08-18.csv',
  report: MOCK_REPORT,
  isLoading: false,
  isError: false,
  error: null,
};

export const MOCK_COVERAGE_REPORTS_QUERY_KEY = 'lightwell-coverage-reports-mock';

const TRACKED_UPLOAD_FILENAMES = [
  MOCK_REPORT_VIEW.filename,
  'requirements.txt',
  'sbom-cyclonedx.json',
  'pom.xml',
];

const buildMockReports = (index: number): CompletedCoverageReport => {
  const createdAt = new Date(Date.parse(MOCK_REPORT.created_at) - index * 24 * 60 * 60 * 1000);
  const total = 120 + index * 37;
  const exact = Math.round(total * 0.6);
  const partial = Math.round(total * 0.15);

  const report: CompletedCoverageReport =
    index === 0
      ? MOCK_REPORT
      : {
          ...MOCK_REPORT,
          uuid: mockReportUuid(index),
          created_at: createdAt.toISOString(),
          completed_at: new Date(createdAt.getTime() + 1000).toISOString(),
          total,
          exact_matches: exact,
          partial_matches: partial,
          unmatched: total - exact - partial,
          covered_count: exact + partial,
          ecosystem_coverage_summary: [],
        };

  return {
    ...report,
    // A report without a persisted filename exercises the session-label fallback.
    ...(index === 2
      ? {}
      : { filename: TRACKED_UPLOAD_FILENAMES[index % TRACKED_UPLOAD_FILENAMES.length] }),
  };
};

export const MOCK_REPORTS: CompletedCoverageReport[] = Array.from({ length: 24 }, (_, index) =>
  buildMockReports(index),
);

export const getMockReportsList = (page: number, limit: number): CoverageReportsListResponse => {
  const offset = (page - 1) * limit;
  return {
    data: MOCK_REPORTS.slice(offset, offset + limit),
    links: { first: '', last: '' },
    meta: { count: MOCK_REPORTS.length, limit, offset },
  };
};

export const MOCK_COVERAGE_REPORT_SESSIONS_QUERY_KEY = 'lightwell-coverage-report-sessions-mock';

const MOCK_SESSIONS: CoverageReportSessionResponse[] = MOCK_REPORTS.map((report, index) => ({
  uuid: `00000000-0000-4000-9000-${String(index + 1).padStart(12, '0')}`,
  display_name: report.filename || 'untitled analysis',
  created_at: report.created_at,
  updated_at: report.completed_at ?? report.created_at,
  tracking_status: index === 0 ? 'active' : 'disabled',
  last_analyzed_at: report.completed_at,
  initial_report_uuid: report.uuid,
  initial_covered_count: report.covered_count,
  last_report_uuid: report.uuid,
  last_report: report,
}));

export const getMockReportDetail = (reportUUID?: string): CompletedCoverageReport | undefined => {
  const session = MOCK_SESSIONS.find(
    (entry) => entry.last_report_uuid === (reportUUID ?? MOCK_REPORT.uuid),
  );
  if (!session?.last_report) return undefined;
  return {
    ...session.last_report,
    session: {
      uuid: session.uuid,
      display_name: session.display_name,
      tracking_status: session.tracking_status,
      initial_report_uuid: session.initial_report_uuid,
      initial_covered_count: session.initial_covered_count,
      created_at: session.created_at,
    },
  };
};

export const getMockSessionsList = (
  page: number,
  limit: number,
  search = '',
): CoverageReportSessionsListResponse<'active'> => {
  const term = search.toLowerCase();
  const tracked = MOCK_SESSIONS.filter((session) => session.tracking_status === 'active').filter(
    (session) => session.display_name.toLowerCase().includes(term),
  );
  const offset = (page - 1) * limit;
  return {
    data: tracked.slice(offset, offset + limit).map((session) => ({ ...session })),
    links: { first: '', last: '' },
    meta: { count: tracked.length, limit, offset },
  };
};

export const updateMockSession = (
  uuid: string,
  patch: UpdateCoverageReportSessionRequest,
): void => {
  const session = MOCK_SESSIONS.find((entry) => entry.uuid === uuid);
  if (!session) {
    return;
  }
  if (patch.display_name !== undefined) {
    const trimmed = patch.display_name.trim();
    if (!trimmed) {
      throw new Error('display_name must not be blank');
    }
    session.display_name = trimmed;
  }
  if (patch.tracking_enabled === false) {
    session.tracking_status = 'disabled';
  }
  session.updated_at = new Date().toISOString();
};
