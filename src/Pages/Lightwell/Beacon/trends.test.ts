import { lightwellConfig } from 'kit/lightwell.config';

import { buildBeaconTrends, getRollingMonths } from './trends';
import type { BeaconGlobalStatistics } from './types';

// 15 Feb 2026: the window crosses the year boundary (Sep … Feb).
const NOW = new Date(2026, 1, 15);

const noRows: BeaconGlobalStatistics = {
  total_vulnerabilities: [],
  shared_vulnerabilities: [],
  shared_packages: [],
};

describe('getRollingMonths', () => {
  it('returns the last six calendar months ending on the current month, oldest first', () => {
    expect(getRollingMonths(NOW)).toEqual([
      { month: 9, label: 'Sep', name: 'September' },
      { month: 10, label: 'Oct', name: 'October' },
      { month: 11, label: 'Nov', name: 'November' },
      { month: 12, label: 'Dec', name: 'December' },
      { month: 1, label: 'Jan', name: 'January' },
      { month: 2, label: 'Feb', name: 'February' },
    ]);
  });

  it('is not thrown off by a 31st-of-the-month "now"', () => {
    expect(getRollingMonths(new Date(2026, 4, 31), 3).map(({ label }) => label)).toEqual([
      'Mar',
      'Apr',
      'May',
    ]);
  });
});

describe('buildBeaconTrends', () => {
  const stats: BeaconGlobalStatistics = {
    total_vulnerabilities: [
      { month: 12, global_count: 30, cid_count: 16 },
      { month: 1, global_count: 100, cid_count: 5 },
      // Older than the window: ignored.
      { month: 6, global_count: 999, cid_count: 999 },
    ],
    shared_vulnerabilities: [{ month: 1, cid_count: 4 }],
    shared_packages: [{ month: 2, cid_count: 3 }],
  };
  const trends = buildBeaconTrends(stats, NOW);
  const metric = (id: string) => trends.metrics.find((m) => m.id === id);

  it('starts at the first month the API returned and shares that axis across the charts', () => {
    expect(trends.months).toEqual(['Dec', 'Jan', 'Feb']);
    expect(trends.since).toBe('December');
    expect(trends.metrics.map((m) => m.id)).toEqual([
      'network',
      'shared-vulnerabilities',
      'shared-packages',
    ]);
  });

  it('accumulates month over month, stacking the member under everyone else', () => {
    const [yours, others] = metric('network')?.series ?? [];

    // Monthly: yours 16 (Dec), 5 (Jan), none (Feb). Cumulative from the first month shown.
    expect(yours.data).toEqual([16, 21, 21]);
    // Monthly others = global_count − cid_count: 14 (Dec), 95 (Jan).
    expect(others.data).toEqual([14, 109, 109]);
  });

  it('adds each month on top of every earlier month, from a July baseline', () => {
    // July: yours 5, others 35, total 40. August: yours 8, others 47, total 55.
    const august = buildBeaconTrends(
      {
        ...noRows,
        total_vulnerabilities: [
          { month: 7, global_count: 40, cid_count: 5 },
          { month: 8, global_count: 55, cid_count: 8 },
        ],
      },
      new Date(2026, 7, 15),
    );
    const [yours, others] = august.metrics[0].series;

    expect(august.months).toEqual(['Jul', 'Aug']);
    expect(august.since).toBe('July');
    expect(yours.data).toEqual([5, 13]);
    expect(others.data).toEqual([35, 82]);
    expect(yours.data[1] + others.data[1]).toBe(95);
  });

  it('shows up to six months when the API has that much history', () => {
    const full = buildBeaconTrends(
      { ...noRows, total_vulnerabilities: [{ month: 3, global_count: 10, cid_count: 2 }] },
      new Date(2026, 7, 15),
    );

    expect(full.months).toEqual(['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug']);
    expect(full.since).toBe('March');
    // The first month is the baseline; later months with no rows hold the total flat.
    expect(full.metrics[0].series[0].data).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it('keeps a month with no row after the first as 0', () => {
    const gap = buildBeaconTrends(
      {
        ...noRows,
        total_vulnerabilities: [
          { month: 6, global_count: 10, cid_count: 4 },
          { month: 8, global_count: 3, cid_count: 1 },
        ],
      },
      new Date(2026, 7, 15),
    );

    expect(gap.months).toEqual(['Jun', 'Jul', 'Aug']);
    expect(gap.metrics[0].series[0].data).toEqual([4, 4, 5]);
  });

  it('trims across the year boundary', () => {
    const wrapped = buildBeaconTrends(
      { ...noRows, shared_packages: [{ month: 11, cid_count: 2 }] },
      NOW,
    );

    expect(wrapped.months).toEqual(['Nov', 'Dec', 'Jan', 'Feb']);
    expect(wrapped.since).toBe('November');
  });

  it('starts at the earliest month any of the datasets returned', () => {
    const early = buildBeaconTrends(
      {
        total_vulnerabilities: [{ month: 1, global_count: 5, cid_count: 1 }],
        shared_vulnerabilities: [],
        shared_packages: [{ month: 12, cid_count: 2 }],
      },
      NOW,
    );

    expect(early.since).toBe('December');
    expect(early.metrics[0].series[0].data).toEqual([0, 1, 1]);
  });

  it('returns no months, no baseline and no charts when the API returned nothing in range', () => {
    expect(buildBeaconTrends(noRows, NOW)).toEqual({ months: [], metrics: [] });
    // Only data older than the window.
    expect(
      buildBeaconTrends(
        { ...noRows, total_vulnerabilities: [{ month: 6, global_count: 9, cid_count: 9 }] },
        NOW,
      ),
    ).toEqual({ months: [], metrics: [] });
  });

  it('never lets "others" go negative when global_count is below cid_count', () => {
    const skewed = buildBeaconTrends(
      {
        ...noRows,
        total_vulnerabilities: [{ month: 2, global_count: 3, cid_count: 5 }],
      },
      NOW,
    );

    expect(skewed.metrics[0].series[1].data).toEqual([0]);
  });

  it('accumulates the shared charts', () => {
    expect(metric('shared-vulnerabilities')?.series[0].data).toEqual([0, 4, 4]);
    expect(metric('shared-packages')?.series[0].data).toEqual([0, 0, 3]);
  });

  it('uses one colour for the member on every chart and a neutral one for others', () => {
    const [yours, others] = metric('network')?.series ?? [];

    expect(yours.fill).toBe(lightwellConfig.colors.stepIcon.blue);
    expect(others.fill).toBe(lightwellConfig.colors.matchStatus.none);
    expect(metric('shared-vulnerabilities')?.series[0].fill).toBe(yours.fill);
    expect(metric('shared-packages')?.series[0].fill).toBe(yours.fill);
  });
});
