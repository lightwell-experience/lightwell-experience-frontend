import {
  getCveCounts,
  getMatchCounts,
  getPartialBreakdownCounts,
  getPartialCounts,
  largestRemainder,
} from './matchCounts';
import type {
  CompletedCoverageReport,
  EcosystemCoveragePercentages,
} from 'services/Lightwell/CoverageReportsApi';

const makeReport = (
  overrides: Partial<CompletedCoverageReport> & {
    percentages?: EcosystemCoveragePercentages[];
  } = {},
): CompletedCoverageReport => {
  const { percentages, ...rest } = overrides;
  return {
    uuid: 'report',
    status: 'completed',
    created_at: '2026-11-20T00:00:00Z',
    completed_at: '2026-11-20T00:00:01Z',
    total: 5,
    exact_matches: 1,
    partial_matches: 3,
    unmatched: 1,
    cve_summary: { critical: 0, important: 0, moderate: 0, low: 0 },
    ecosystem_coverage_summary: [
      {
        ecosystem: 'Java',
        supported: true,
        total: 5,
        exact_matches: 1,
        partial_matches: 3,
        unmatched: 1,
      },
    ],
    ...(percentages ? { ecosystem_coverage_percentages: percentages } : {}),
    ...rest,
  };
};

const javaPct: EcosystemCoveragePercentages = {
  ecosystem: 'Java',
  exact: 20,
  major: 0,
  minor: 20,
  patch: 20,
  major_higher: 0,
  major_lower: 0,
  none: 20,
  no_coverage: 20,
};

describe('getPartialBreakdownCounts', () => {
  it('returns null when percentages are absent', () => {
    expect(getPartialBreakdownCounts(makeReport())).toBeNull();
  });

  it('derives the per-level counts from percentages × ecosystem total', () => {
    // Java total 5: minor/patch/none = 20% = 1 pkg each, major 0 → {0,1,1,1}.
    expect(getPartialBreakdownCounts(makeReport({ percentages: [javaPct] }))).toEqual({
      major: 0,
      minor: 1,
      patch: 1,
      differentMajor: 1,
    });
  });

  it('folds major_higher and major_lower into the "None (different major)" level', () => {
    // Backend buckets: 20% none + 20% major_higher + 20% major_lower of 5 pkgs → none = 3.
    const pct = { ...javaPct, none: 20, major_higher: 20, major_lower: 20, minor: 0, patch: 0 };
    expect(getPartialBreakdownCounts(makeReport({ percentages: [pct] }))).toEqual({
      major: 0,
      minor: 0,
      patch: 0,
      differentMajor: 3,
    });
  });

  it('scales the four levels to sum exactly to partial_matches (no rounding drift)', () => {
    // Fractional weights (total 7, uneven %s) must still sum to partial_matches.
    const report = makeReport({
      total: 7,
      exact_matches: 2,
      partial_matches: 3,
      unmatched: 2,
      ecosystem_coverage_summary: [
        {
          ecosystem: 'Java',
          supported: true,
          total: 7,
          exact_matches: 2,
          partial_matches: 3,
          unmatched: 2,
        },
      ],
      percentages: [
        {
          ecosystem: 'Java',
          exact: 28.6,
          major: 10,
          minor: 20,
          patch: 20,
          major_higher: 0,
          major_lower: 0,
          none: 0,
          no_coverage: 0,
        },
      ],
    });
    const counts = getPartialBreakdownCounts(report)!;
    expect(counts.major + counts.minor + counts.patch + counts.differentMajor).toBe(3);
  });
});

describe('getPartialCounts', () => {
  it('is empty when percentages are absent', () => {
    expect(getPartialCounts(makeReport())).toEqual([]);
  });

  it('lists the four partial levels in ring order, with tooltips', () => {
    const counts = getPartialCounts(makeReport({ percentages: [javaPct] }));

    expect(counts.map(({ status, value }) => [status, value])).toEqual([
      ['patch', 1],
      ['minor', 1],
      ['major', 0],
      ['differentMajor', 1],
    ]);
    expect(counts.every(({ tooltip }) => Boolean(tooltip))).toBe(true);
  });
});

describe('getMatchCounts', () => {
  it('lists exact / partial / no match from the report', () => {
    expect(getMatchCounts(makeReport()).map(({ status, value }) => [status, value])).toEqual([
      ['exact', 1],
      ['partial', 3],
      ['none', 1],
    ]);
  });
});

describe('largestRemainder', () => {
  it('distributes the target so the integers sum exactly to it', () => {
    const result = largestRemainder([23, 76, 27, 15], 10);
    expect(result).toHaveLength(4);
    expect(result.reduce((sum, n) => sum + n, 0)).toBe(10);
  });

  it('returns all zeros when weights sum to zero or target is non-positive', () => {
    expect(largestRemainder([0, 0, 0], 5)).toEqual([0, 0, 0]);
    expect(largestRemainder([1, 2, 3], 0)).toEqual([0, 0, 0]);
  });

  it('assigns leftover units to the largest remainders first', () => {
    // Equal weights, target 2 over 3 buckets: each ideal 0.667, two leftovers → first two.
    expect(largestRemainder([1, 1, 1], 2)).toEqual([1, 1, 0]);
  });
});

describe('getCveCounts', () => {
  it('lists the fixed CVEs by severity, most severe first', () => {
    const counts = getCveCounts(
      makeReport({ cve_summary: { critical: 23, important: 76, moderate: 27, low: 15 } }),
    );

    expect(counts).toEqual([
      { status: 'critical', value: 23 },
      { status: 'important', value: 76 },
      { status: 'moderate', value: 27 },
      { status: 'low', value: 15 },
    ]);
  });
});
