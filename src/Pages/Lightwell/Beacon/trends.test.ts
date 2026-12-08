import { lightwellConfig } from 'kit/lightwell.config';
import type { LightwellBeaconGlobalStatisticsResponse } from 'services/Lightwell/BeaconApi';

import { buildBeaconTrends } from './trends';

type Counts = {
  global?: number[];
  cid?: number[];
  sharedVulnerabilities?: number[];
  sharedPackages?: number[];
};

const zeros = () => Array<number>(12).fill(0);

/**
 * A response shaped like the real API: 12 consecutive calendar months, oldest first, every
 * series present for every month, zero where nothing happened. `startMonth` is the 1-12
 * month of the first row. Counts are per month, like the API sends them.
 */
const response = (
  startMonth: number,
  {
    global = zeros(),
    cid = zeros(),
    sharedVulnerabilities = zeros(),
    sharedPackages = zeros(),
  }: Counts = {},
): LightwellBeaconGlobalStatisticsResponse => {
  const months = Array.from({ length: 12 }, (_, i) => ((startMonth - 1 + i) % 12) + 1);
  return {
    total_vulnerabilities: months.map((month, i) => ({
      month,
      global_count: global[i],
      cid_count: cid[i],
    })),
    shared_vulnerabilities: months.map((month, i) => ({
      month,
      cid_count: sharedVulnerabilities[i],
    })),
    shared_packages: months.map((month, i) => ({ month, cid_count: sharedPackages[i] })),
  };
};

/** Zeros with `values` placed from `index` on. */
const at = (index: number, values: number[]) => {
  const out = zeros();
  values.forEach((value, i) => {
    out[index + i] = value;
  });
  return out;
};

describe('buildBeaconTrends', () => {
  it('starts at the first month with any count and names it as the baseline', () => {
    // Window Sep..Aug. First activity in July (index 10).
    const trends = buildBeaconTrends(
      response(9, { global: at(10, [40, 55]), cid: at(10, [5, 8]) }),
    );

    expect(trends.months).toEqual(['Jul', 'Aug']);
    expect(trends.since).toBe('July');
  });

  it('adds each month on top of every earlier month, others being global minus the member', () => {
    // July: yours 5, others 35, total 40. August: yours 8, others 47, total 55.
    const [yours, others] = buildBeaconTrends(
      response(9, { global: at(10, [40, 55]), cid: at(10, [5, 8]) }),
    ).metrics[0].series;

    expect(yours.data).toEqual([5, 13]);
    expect(others.data).toEqual([35, 82]);
    expect(yours.data[1] + others.data[1]).toBe(95);
  });

  it('reads the month axis from the response, across a year boundary', () => {
    // Window Nov..Oct. First activity in February (index 3).
    const trends = buildBeaconTrends(response(11, { global: at(3, [9]), cid: at(3, [2]) }));

    expect(trends.months).toEqual(['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct']);
    expect(trends.since).toBe('February');
  });

  it('shows all 12 months when the first one already has data', () => {
    const trends = buildBeaconTrends(response(1, { global: at(0, [3]), cid: at(0, [1]) }));

    expect(trends.months).toHaveLength(12);
    expect(trends.since).toBe('January');
    // One event in the baseline month, then nothing: the total holds flat.
    expect(trends.metrics[0].series[0].data).toEqual(Array(12).fill(1));
  });

  it('keeps a quiet month after the first as a flat step in the running total', () => {
    // Window Jan..Dec. Activity in June (index 5) and August (index 7) only.
    const [yours] = buildBeaconTrends(
      response(1, { global: at(5, [10, 0, 3]), cid: at(5, [4, 0, 1]) }),
    ).metrics[0].series;

    expect(yours.data).toEqual([4, 4, 5, 5, 5, 5, 5]);
  });

  it('starts at the earliest month any of the three series has data', () => {
    const trends = buildBeaconTrends(
      response(1, {
        global: at(4, [5]),
        cid: at(4, [1]),
        sharedPackages: at(2, [2]),
      }),
    );

    expect(trends.since).toBe('March');
    expect(trends.metrics[0].series[0].data[0]).toBe(0);
    expect(trends.metrics[2].series[0].data[0]).toBe(2);
  });

  it('returns nothing to chart when every month is zero', () => {
    expect(buildBeaconTrends(response(1))).toEqual({ months: [], metrics: [] });
  });

  it('returns nothing to chart for the empty arrays sent for a CID the user cannot see', () => {
    expect(
      buildBeaconTrends({
        total_vulnerabilities: [],
        shared_vulnerabilities: [],
        shared_packages: [],
      }),
    ).toEqual({ months: [], metrics: [] });
  });

  it('builds the axis from whichever series has rows', () => {
    const full = response(1, { sharedVulnerabilities: at(10, [3]) });
    const trends = buildBeaconTrends({ ...full, total_vulnerabilities: [] });

    expect(trends.months).toEqual(['Nov', 'Dec']);
    expect(trends.metrics[1].series[0].data).toEqual([3, 3]);
  });

  it('never lets "others" go negative when global_count is below cid_count', () => {
    const [, others] = buildBeaconTrends(
      response(1, { global: at(2, [3, 10]), cid: at(2, [5, 4]) }),
    ).metrics[0].series;

    // March: 3 - 5 clamps to 0. April: 10 - 4 = 6, then flat.
    expect(others.data.slice(0, 3)).toEqual([0, 6, 6]);
  });

  it('accumulates the shared charts', () => {
    const trends = buildBeaconTrends(
      response(1, {
        global: at(3, [1]),
        sharedVulnerabilities: at(3, [4, 0, 2]),
        sharedPackages: at(4, [3, 1]),
      }),
    );

    expect(trends.metrics[1].series[0].data.slice(0, 4)).toEqual([4, 4, 6, 6]);
    expect(trends.metrics[2].series[0].data.slice(0, 4)).toEqual([0, 3, 4, 4]);
  });

  it('uses one colour for the member on every chart and a neutral one for others', () => {
    const { metrics } = buildBeaconTrends(
      response(1, { global: at(0, [5]), cid: at(0, [1]), sharedPackages: at(0, [1]) }),
    );
    const [yours, others] = metrics[0].series;

    expect(yours.fill).toBe(lightwellConfig.colors.stepIcon.blue);
    expect(others.fill).toBe(lightwellConfig.colors.matchStatus.none);
    expect(metrics[1].series[0].fill).toBe(yours.fill);
    expect(metrics[2].series[0].fill).toBe(yours.fill);
  });

  it('exposes the three charts in order', () => {
    const { metrics } = buildBeaconTrends(response(1, { global: at(0, [5]), cid: at(0, [1]) }));

    expect(metrics.map((metric) => metric.id)).toEqual([
      'network',
      'shared-vulnerabilities',
      'shared-packages',
    ]);
  });

  it('marks a metric empty when every count in it is zero, whatever the other metrics show', () => {
    // Only the network has activity: the two shared metrics have nothing to plot.
    const { metrics } = buildBeaconTrends(response(1, { global: at(3, [9]), cid: at(3, [2]) }));
    const empty = Object.fromEntries(metrics.map((metric) => [metric.id, metric.isEmpty]));

    expect(empty).toEqual({
      network: false,
      'shared-vulnerabilities': true,
      'shared-packages': true,
    });
  });

  it('does not mark a metric empty when it has a count in any month', () => {
    const { metrics } = buildBeaconTrends(
      response(1, { global: at(2, [4]), cid: at(2, [1]), sharedVulnerabilities: at(5, [2]) }),
    );
    const empty = Object.fromEntries(metrics.map((metric) => [metric.id, metric.isEmpty]));

    expect(empty).toEqual({
      network: false,
      'shared-vulnerabilities': false,
      'shared-packages': true,
    });
  });

  it('gives each metric a message to show in place of an empty plot', () => {
    const { metrics } = buildBeaconTrends(response(1, { global: at(0, [5]), cid: at(0, [1]) }));

    expect(metrics.map((metric) => metric.emptyText)).toEqual([
      'No fixes shipped in this period.',
      'No vulnerabilities shared with another member in this period.',
      'No packages shared with another member in this period.',
    ]);
  });
});
