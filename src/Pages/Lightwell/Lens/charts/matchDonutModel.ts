import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';
import {
  COVERAGE_DISPLAY_MATCH_LABEL,
  COVERAGE_DISPLAY_MATCHES,
  getMatchedPackageCount,
  getReportMatchCounts,
} from '../utils/matchSegments';

export const COVERAGE_DONUT_WIDTH = 320;
export const COVERAGE_DONUT_HEIGHT = 280;
export const COVERAGE_DONUT_PADDING = { bottom: 10, left: 10, right: 10, top: 10 };
export const COVERAGE_DONUT_TITLE_LINE_HEIGHT = 1.6;

export const getMatchedPackagePercentage = (report: CompletedCoverageReport): number =>
  report.total > 0
    ? Math.round((getMatchedPackageCount(getReportMatchCounts(report)) / report.total) * 100)
    : 0;

export const getMatchDonutChartHeight = (width: number): number =>
  Math.round((width * COVERAGE_DONUT_HEIGHT) / COVERAGE_DONUT_WIDTH);

export type DonutDatum = {
  x: string;
  y: number;
};

export const getDonutData = (report: CompletedCoverageReport): DonutDatum[] => {
  const counts = getReportMatchCounts(report);
  return COVERAGE_DISPLAY_MATCHES.map((id) => ({
    x: COVERAGE_DISPLAY_MATCH_LABEL[id],
    y: counts[id],
  }));
};

export const getDonutLabel = ({ datum }: { datum: DonutDatum }): string =>
  `${datum.x}: ${datum.y} packages`;
