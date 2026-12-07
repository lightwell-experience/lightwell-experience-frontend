import type { LwMetricsTrendSeries } from 'kit/components/assemblies';
import { lightwellConfig } from 'kit/lightwell.config';

import type { BeaconGlobalStatistics } from './types';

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
};

export type BeaconTrends = {
  /** Month labels, oldest first. Shared by every chart. Empty when there is no history. */
  months: string[];
  /** Full name of the first month shown (e.g. "July"); the baseline of the running totals. */
  since?: string;
  metrics: BeaconTrendMetric[];
};

export const TREND_WINDOW_MONTHS = 6;

// One colour means "your data" on every chart; other members are neutral. Both are borrowed
// placeholder tokens (the stepper's blue and Lens's "no match" gray) until design agrees a
// palette for these charts.
const YOURS_FILL = lightwellConfig.colors.stepIcon.blue;
const OTHERS_FILL = lightwellConfig.colors.matchStatus.none;

type TrendMonth = { month: number; label: string; name: string };

/** The last `count` calendar months ending on `now`'s month, oldest first. */
export function getRollingMonths(now = new Date(), count = TREND_WINDOW_MONTHS): TrendMonth[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return {
      month: date.getMonth() + 1,
      label: date.toLocaleString('en-US', { month: 'short' }),
      name: date.toLocaleString('en-US', { month: 'long' }),
    };
  });
}

/**
 * Index of the earliest month in `rolling` that the API returned any row for, or -1 when it
 * returned none. The API looks back at most 6 months and sends fewer for a short history, so
 * months before this are not part of the member's story and are not plotted.
 */
const firstMonthWithData = (rolling: TrendMonth[], stats: BeaconGlobalStatistics): number => {
  const returned = new Set(
    [...stats.total_vulnerabilities, ...stats.shared_vulnerabilities, ...stats.shared_packages].map(
      ({ month }) => month,
    ),
  );
  return rolling.findIndex(({ month }) => returned.has(month));
};

/** Counts by month number; a month the API did not return plots as 0. */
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

export function buildBeaconTrends(stats: BeaconGlobalStatistics, now = new Date()): BeaconTrends {
  const rolling = getRollingMonths(now);
  const start = firstMonthWithData(rolling, stats);
  if (start === -1) return { months: [], metrics: [] };

  const months = rolling.slice(start);
  const own = countsByMonth(stats.total_vulnerabilities, months, (row) => row.cid_count);
  const global = countsByMonth(stats.total_vulnerabilities, months, (row) => row.global_count);
  // `global_count` includes the member's own count. Clamp per month, then accumulate.
  const others = global.map((total, i) => Math.max(0, total - own[i]));

  return {
    months: months.map(({ label }) => label),
    since: months[0].name,
    metrics: [
      {
        id: 'network',
        // TODO(LWLP-6371): the counts are vulnerabilities; this wording may change to match.
        title: 'Fixes contributed to the Lightwell Network',
        help: 'Fixes completed for you, compared with fixes completed for all other members across the Lightwell Network, as a running total from the first month shown. Together they make up the total number of fixes in the network.',
        series: [
          { id: 'yours', label: 'Your fixes', data: cumulative(own), fill: YOURS_FILL },
          {
            id: 'others',
            label: "Other members' fixes",
            data: cumulative(others),
            fill: OTHERS_FILL,
          },
        ],
      },
      {
        id: 'shared-vulnerabilities',
        title: 'Shared Vulnerabilities',
        help: "The number of vulnerabilities you've submitted that at least one other member has also submitted, as a running total from the first month shown.",
        series: [
          {
            id: 'shared',
            label: 'Shared vulnerabilities',
            data: cumulative(
              countsByMonth(stats.shared_vulnerabilities, months, (row) => row.cid_count),
            ),
            fill: YOURS_FILL,
          },
        ],
      },
      {
        id: 'shared-packages',
        title: 'Shared Packages',
        help: 'The number of packages you requested fixes for that other members also requested, as a running total from the first month shown.',
        series: [
          {
            id: 'shared',
            label: 'Shared packages',
            data: cumulative(countsByMonth(stats.shared_packages, months, (row) => row.cid_count)),
            fill: YOURS_FILL,
          },
        ],
      },
    ],
  };
}
