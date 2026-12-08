import type { LwMetricsTrendSeries } from 'kit/components/assemblies';
import { lightwellConfig } from 'kit/lightwell.config';

import type { LightwellBeaconGlobalStatisticsResponse } from 'services/Lightwell/BeaconApi';

/**
 * Beacon submission-trends model (LWLP-6371): maps the `global_statistics` payload
 * (LWLP-6369) onto one `LwMetricsTrendChart` per metric. Pure and domain-owned; the kit
 * chart knows nothing about Beacon.
 */
export type BeaconTrendMetric = {
  id: string;
  title: string;
  help: string;
  series: LwMetricsTrendSeries[];
  /** True when every count in every series is zero: show `emptyText`, not an empty plot. */
  isEmpty: boolean;
  emptyText: string;
};

export type BeaconTrends = {
  /** Month labels, oldest first. Shared by every chart. Empty when there is no history. */
  months: string[];
  /** Full name of the first month shown (e.g. "July"); the baseline of the running totals. */
  since?: string;
  metrics: BeaconTrendMetric[];
};

// One colour means "your data" on every chart; other members are neutral. Both are borrowed
// placeholder tokens (the stepper's blue and Lens's "no match" gray) until design agrees a
// palette for these charts.
const YOURS_FILL = lightwellConfig.colors.stepIcon.blue;
const OTHERS_FILL = lightwellConfig.colors.matchStatus.none;

type TrendMonth = { month: number; label: string; name: string };

/** Month names from a 1-12 month number. The API sends no year, and names do not need one. */
const toTrendMonth = (month: number): TrendMonth => {
  const date = new Date(2000, month - 1, 1);
  return {
    month,
    label: date.toLocaleString('en-US', { month: 'short' }),
    name: date.toLocaleString('en-US', { month: 'long' }),
  };
};

/**
 * The month axis comes from the response itself: the API returns the trailing 12 UTC calendar
 * months, oldest first, in every series. Reading the axis from the response, not from the
 * browser's clock, keeps it right near month boundaries and across time zones. The longest
 * series is used, so a short or empty one cannot shorten the axis.
 */
const monthsOf = (stats: LightwellBeaconGlobalStatisticsResponse): TrendMonth[] =>
  [stats.total_vulnerabilities, stats.shared_vulnerabilities, stats.shared_packages]
    .reduce((longest, rows) => (rows.length > longest.length ? rows : longest))
    .map(({ month }) => toTrendMonth(month));

/** Counts by month number; a month a series does not include counts as 0. */
const countsByMonth = <T extends { month: number }>(
  rows: T[],
  months: TrendMonth[],
  pick: (row: T) => number,
): number[] => {
  const byMonth = new Map(rows.map((row) => [row.month, pick(row)]));
  return months.map(({ month }) => byMonth.get(month) ?? 0);
};

/**
 * Running total: each month's value is its own count plus every earlier month's, starting
 * from the first month shown. The API sends per-month counts.
 */
const cumulative = (counts: number[]): number[] => {
  let total = 0;
  return counts.map((count) => (total += count));
};

type MetricDefinition = Omit<BeaconTrendMetric, 'isEmpty'>;

/** A metric whose counts are all zero has nothing to plot, whatever the other metrics show. */
const toMetric = (metric: MetricDefinition): BeaconTrendMetric => ({
  ...metric,
  isEmpty: metric.series.every(({ data }) => data.every((count) => count === 0)),
});

export function buildBeaconTrends(stats: LightwellBeaconGlobalStatisticsResponse): BeaconTrends {
  const axis = monthsOf(stats);
  const own = countsByMonth(stats.total_vulnerabilities, axis, (row) => row.cid_count);
  const global = countsByMonth(stats.total_vulnerabilities, axis, (row) => row.global_count);
  // `global_count` includes the member's own count. Clamp per month, then accumulate.
  const others = global.map((total, i) => Math.max(0, total - own[i]));
  const sharedVulnerabilities = countsByMonth(
    stats.shared_vulnerabilities,
    axis,
    (row) => row.cid_count,
  );
  const sharedPackages = countsByMonth(stats.shared_packages, axis, (row) => row.cid_count);

  // The API zero-fills all 12 months, so a short history shows up as leading months with
  // nothing in any series. The first month with anything is where the story, and the running
  // totals, start. No such month means no history (or a CID the user cannot see).
  const start = axis.findIndex(
    (_, i) => own[i] || global[i] || sharedVulnerabilities[i] || sharedPackages[i],
  );
  if (start === -1) return { months: [], metrics: [] };
  const fromStart = (counts: number[]) => cumulative(counts.slice(start));
  const months = axis.slice(start);

  return {
    months: months.map(({ label }) => label),
    since: months[0].name,
    metrics: [
      toMetric({
        id: 'network',
        title: 'Fixes contributed to the Lightwell Network',
        help: 'Fixes completed for you, compared with fixes completed for all other members across the Lightwell Network, as a running total from the first month shown. Together they make up the total number of fixes in the network.',
        series: [
          { id: 'yours', label: 'Your fixes', data: fromStart(own), fill: YOURS_FILL },
          {
            id: 'others',
            label: "Other members' fixes",
            data: fromStart(others),
            fill: OTHERS_FILL,
          },
        ],
        emptyText: 'No fixes shipped in this period.',
      }),
      toMetric({
        id: 'shared-vulnerabilities',
        title: 'Shared Vulnerabilities',
        help: "The number of vulnerabilities you've submitted that at least one other member has also submitted, as a running total from the first month shown.",
        series: [
          {
            id: 'shared',
            label: 'Shared vulnerabilities',
            data: fromStart(sharedVulnerabilities),
            fill: YOURS_FILL,
          },
        ],
        emptyText: 'No vulnerabilities shared with another member in this period.',
      }),
      toMetric({
        id: 'shared-packages',
        title: 'Shared Packages',
        help: 'The number of packages you requested fixes for that other members also requested, as a running total from the first month shown.',
        series: [
          {
            id: 'shared',
            label: 'Shared packages',
            data: fromStart(sharedPackages),
            fill: YOURS_FILL,
          },
        ],
        emptyText: 'No packages shared with another member in this period.',
      }),
    ],
  };
}
