import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';

type CoverageCounts = Pick<CompletedCoverageReport, 'covered_count' | 'total'>;

export const getCoveredPackageCount = (report: CoverageCounts): number => report.covered_count;

const coveragePercentage = (covered: number, total: number): number =>
  total > 0 ? Math.round((covered / total) * 100) : 0;

export const getCoveredPackagePercentage = (report: CoverageCounts): number =>
  coveragePercentage(report.covered_count, report.total);

export const getCoverageImprovement = (
  report: CoverageCounts,
  initialCoveredCount: number | null | undefined,
) => {
  if (initialCoveredCount == null || report.total <= 0) return null;
  if (report.covered_count <= initialCoveredCount) return null;
  return {
    gain: report.covered_count - initialCoveredCount,
    initialPercentage: coveragePercentage(initialCoveredCount, report.total),
    currentPercentage: coveragePercentage(report.covered_count, report.total),
  };
};
