import type {
  CompletedCoverageReport,
  CoverageReportPackage,
  EcosystemCoverageCounts,
  EcosystemCoverageSummary,
} from 'services/Lightwell/CoverageReportsApi';

// Display buckets for Lens. Exact, patch, minor, and major stay separate.
// A different major version, plus packages missing from the catalog, is no match.
export const COVERAGE_DISPLAY_MATCHES = ['exact', 'patch', 'minor', 'major', 'none'] as const;

export type CoverageDisplayMatch = (typeof COVERAGE_DISPLAY_MATCHES)[number];

export type CoverageSegmentCounts = Record<CoverageDisplayMatch, number>;

export const COVERAGE_DISPLAY_MATCH_LABEL: Record<CoverageDisplayMatch, string> = {
  exact: 'Exact match',
  patch: 'Patch match',
  minor: 'Minor match',
  major: 'Major match',
  none: 'No match',
};

export const COVERAGE_DISPLAY_MATCH_TOOLTIP: Record<CoverageDisplayMatch, string> = {
  exact: 'Package name and version found in the catalog.',
  patch:
    'Your version is not in the catalog, but the nearest catalog version matches down to the patch version; only the 4th component differs.',
  minor:
    'Your version is not in the catalog, but the nearest catalog version matches the major and minor version; the patch differs.',
  major:
    'Your version is not in the catalog, but the nearest catalog version matches the major version; the minor differs.',
  none: 'Package name is not found in the catalog, belongs to an unsupported ecosystem, or the nearest catalog version is a different major version. Unmatched packages are automatically logged for future catalog consideration.',
};

type PackageMatch = Pick<CoverageReportPackage, 'match_status' | 'match_segment'>;

export const getCoverageDisplayMatch = (pkg: PackageMatch): CoverageDisplayMatch => {
  if (pkg.match_status === 'exact') return 'exact';
  if (pkg.match_status === 'partial' && pkg.match_segment === 'patch') return 'patch';
  if (pkg.match_status === 'partial' && pkg.match_segment === 'minor') return 'minor';
  if (pkg.match_status === 'partial' && pkg.match_segment === 'major') return 'major';
  return 'none';
};

export type EcosystemMatchCounts = {
  ecosystem: string;
  supported: boolean;
  exact: number;
  patch: number;
  minor: number;
  major: number;
  none: number;
};

const noneFromCounts = (counts: EcosystemCoverageCounts): number =>
  (counts.major_higher ?? 0) +
  (counts.major_lower ?? 0) +
  (counts.none ?? 0) +
  (counts.no_coverage ?? 0);

const fromCounts = (
  summary: EcosystemCoverageSummary,
  counts: EcosystemCoverageCounts,
): EcosystemMatchCounts => ({
  ecosystem: summary.ecosystem,
  supported: summary.supported,
  exact: counts.exact ?? 0,
  patch: counts.patch ?? 0,
  minor: counts.minor ?? 0,
  major: counts.major ?? 0,
  none: noneFromCounts(counts),
});

export const getEcosystemMatchCounts = (
  report: CompletedCoverageReport,
): EcosystemMatchCounts[] => {
  const countsByEcosystem = new Map(
    (report.ecosystem_coverage_counts ?? []).map((entry) => [entry.ecosystem, entry]),
  );

  return report.ecosystem_coverage_summary.map((summary) =>
    fromCounts(
      summary,
      countsByEcosystem.get(summary.ecosystem) ?? { ecosystem: summary.ecosystem },
    ),
  );
};

export const getReportMatchCounts = (report: CompletedCoverageReport): CoverageSegmentCounts => {
  if (report.ecosystem_coverage_summary.length === 0) {
    return {
      exact: report.exact_matches,
      patch: 0,
      minor: 0,
      major: 0,
      none: report.partial_matches + report.unmatched,
    };
  }

  return getEcosystemMatchCounts(report).reduce<CoverageSegmentCounts>(
    (totals, ecosystem) => ({
      exact: totals.exact + ecosystem.exact,
      patch: totals.patch + ecosystem.patch,
      minor: totals.minor + ecosystem.minor,
      major: totals.major + ecosystem.major,
      none: totals.none + ecosystem.none,
    }),
    { exact: 0, patch: 0, minor: 0, major: 0, none: 0 },
  );
};

export const getMatchedPackageCount = (counts: CoverageSegmentCounts): number =>
  counts.exact + counts.patch + counts.minor + counts.major;

// Tracking baselines count every exact or partial match, independently of the chart's buckets.
export const getCoveredPackageCount = (report: CompletedCoverageReport): number =>
  report.exact_matches + report.partial_matches;

export const getCoveredPackagePercentage = (report: CompletedCoverageReport): number =>
  report.total > 0 ? Math.round((getCoveredPackageCount(report) / report.total) * 100) : 0;
