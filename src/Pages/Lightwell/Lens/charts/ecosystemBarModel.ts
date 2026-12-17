import { getEcosystemMatchColor, UNMATCHED_FILL } from './chartTheme';
import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';
import { formatEcosystemName } from '../utils/ecosystem';
import {
  COVERAGE_DISPLAY_MATCH_LABEL,
  getEcosystemMatchCounts,
  type CoverageDisplayMatch,
  type EcosystemMatchCounts,
} from '../utils/matchSegments';

export const getEcosystemBarChartHeight = (ecosystemCount: number): number =>
  75 + ecosystemCount * 55;

export type EcosystemBarDatum = {
  x: string;
  y: number;
  fill: string;
  supported: boolean;
};

export type EcosystemChartLegendItem = {
  id: CoverageDisplayMatch;
  label: string;
  fills: string[];
};

type EcosystemChartModel = {
  exactPackages: EcosystemBarDatum[];
  patchPackages: EcosystemBarDatum[];
  minorPackages: EcosystemBarDatum[];
  majorPackages: EcosystemBarDatum[];
  unmatchedPackages: EcosystemBarDatum[];
};

export const hasBarData = (bars: EcosystemBarDatum[]): boolean => bars.some(({ y }) => y > 0);

const orderEcosystems = (rows: EcosystemMatchCounts[]): EcosystemMatchCounts[] =>
  [...rows].sort((a, b) => {
    if (a.supported !== b.supported) return a.supported ? 1 : -1; // Unsupported first
    if (!a.supported) return a.none - b.none;
    if (a.exact !== b.exact) return a.exact - b.exact;
    if (a.patch !== b.patch) return a.patch - b.patch;
    if (a.minor !== b.minor) return a.minor - b.minor;
    return a.major - b.major;
  });

const getSeriesFill =
  (matchStatus: Exclude<CoverageDisplayMatch, 'none'>) =>
  (eco: EcosystemMatchCounts): string =>
    eco.supported ? getEcosystemMatchColor(eco.ecosystem, matchStatus) : UNMATCHED_FILL;

const toBarSeries = (
  rows: EcosystemMatchCounts[],
  getCount: (eco: EcosystemMatchCounts) => number,
  getFill: (eco: EcosystemMatchCounts) => string,
): EcosystemBarDatum[] =>
  rows.map((eco) => ({
    x: eco.ecosystem,
    y: getCount(eco),
    fill: getFill(eco),
    supported: eco.supported,
  }));

export const getEcosystemChartModel = (report: CompletedCoverageReport): EcosystemChartModel => {
  const rows = orderEcosystems(getEcosystemMatchCounts(report));

  return {
    exactPackages: toBarSeries(rows, (eco) => eco.exact, getSeriesFill('exact')),
    patchPackages: toBarSeries(rows, (eco) => eco.patch, getSeriesFill('patch')),
    minorPackages: toBarSeries(rows, (eco) => eco.minor, getSeriesFill('minor')),
    majorPackages: toBarSeries(rows, (eco) => eco.major, getSeriesFill('major')),
    unmatchedPackages: toBarSeries(
      rows,
      (eco) => eco.none,
      () => UNMATCHED_FILL,
    ),
  };
};

export const formatIntegerTicks = (tick: number): string =>
  Number.isInteger(tick) ? tick.toString() : '';

export const getLegendItems = (model: EcosystemChartModel): EcosystemChartLegendItem[] => [
  {
    id: 'exact',
    label: COVERAGE_DISPLAY_MATCH_LABEL.exact,
    fills: model.exactPackages.map((bar) => bar.fill),
  },
  {
    id: 'patch',
    label: COVERAGE_DISPLAY_MATCH_LABEL.patch,
    fills: model.patchPackages.map((bar) => bar.fill),
  },
  {
    id: 'minor',
    label: COVERAGE_DISPLAY_MATCH_LABEL.minor,
    fills: model.minorPackages.map((bar) => bar.fill),
  },
  {
    id: 'major',
    label: COVERAGE_DISPLAY_MATCH_LABEL.major,
    fills: model.majorPackages.map((bar) => bar.fill),
  },
  {
    id: 'none',
    label: COVERAGE_DISPLAY_MATCH_LABEL.none,
    fills: [UNMATCHED_FILL],
  },
];

export type EcosystemChartA11yTable = {
  columns: string[];
  rows: { ecosystem: string; values: number[] }[];
};

export const getEcosystemChartA11yTable = (model: EcosystemChartModel): EcosystemChartA11yTable => {
  const legendItems = getLegendItems(model);

  const seriesByLegendId = {
    exact: model.exactPackages,
    patch: model.patchPackages,
    minor: model.minorPackages,
    major: model.majorPackages,
    none: model.unmatchedPackages,
  };

  return {
    columns: legendItems.map((item) => item.label),
    rows: model.exactPackages.map((bar, index) => ({
      ecosystem: formatEcosystemName(bar.x, bar.supported),
      values: legendItems.map((item) => seriesByLegendId[item.id][index].y),
    })),
  };
};
