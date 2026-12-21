import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';

import { getMatchedPackagePercentage } from '../charts/matchDonutModel';
import {
  getCoverageDisplayMatch,
  getEcosystemMatchCounts,
  getReportMatchCounts,
} from './matchSegments';

const report = (overrides: Partial<CompletedCoverageReport> = {}): CompletedCoverageReport => ({
  uuid: 'report',
  status: 'completed',
  created_at: '2026-08-18T12:00:00Z',
  completed_at: '2026-08-18T12:01:00Z',
  total: 0,
  exact_matches: 0,
  partial_matches: 0,
  unmatched: 0,
  covered_count: 0,
  cve_summary: { critical: 0, important: 0, moderate: 0, low: 0 },
  ecosystem_coverage_summary: [],
  ...overrides,
});

describe('getCoverageDisplayMatch', () => {
  it('keeps exact, patch, minor, and major, and folds a different major into no match', () => {
    expect(getCoverageDisplayMatch({ match_status: 'exact', match_segment: 'none' })).toBe('exact');
    expect(getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'patch' })).toBe(
      'patch',
    );
    expect(getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'minor' })).toBe(
      'minor',
    );
    expect(getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'major' })).toBe(
      'major',
    );
    expect(
      getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'major-higher' }),
    ).toBe('none');
    expect(getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'major-lower' })).toBe(
      'none',
    );
    expect(getCoverageDisplayMatch({ match_status: 'partial', match_segment: 'none' })).toBe(
      'none',
    );
    expect(getCoverageDisplayMatch({ match_status: 'none', match_segment: 'none' })).toBe('none');
    expect(getCoverageDisplayMatch({ match_status: 'partial' })).toBe('none');
  });
});

describe('getReportMatchCounts', () => {
  it('splits partial matches into patch, minor, and major and leaves a different major as no match', () => {
    const coverage = report({
      total: 7,
      exact_matches: 2,
      partial_matches: 4,
      unmatched: 1,
      ecosystem_coverage_summary: [
        {
          ecosystem: 'Java',
          supported: true,
          total: 7,
          exact_matches: 2,
          partial_matches: 4,
          unmatched: 1,
        },
      ],
      ecosystem_coverage_counts: [
        {
          ecosystem: 'Java',
          exact: 2,
          major: 1,
          minor: 1,
          patch: 1,
          none: 1,
          no_coverage: 1,
        },
      ],
    });

    expect(getEcosystemMatchCounts(coverage)).toEqual([
      { ecosystem: 'Java', supported: true, exact: 2, patch: 1, minor: 1, major: 1, none: 2 },
    ]);
    expect(getMatchedPackagePercentage(coverage)).toBe(71);
  });

  it('keeps a single patch match from the exact counts', () => {
    const coverage = report({
      total: 5000,
      exact_matches: 4999,
      partial_matches: 1,
      unmatched: 0,
      ecosystem_coverage_summary: [
        {
          ecosystem: 'Java',
          supported: true,
          total: 5000,
          exact_matches: 4999,
          partial_matches: 1,
          unmatched: 0,
        },
      ],
      ecosystem_coverage_counts: [{ ecosystem: 'Java', exact: 4999, patch: 1 }],
    });

    expect(getEcosystemMatchCounts(coverage)).toEqual([
      { ecosystem: 'Java', supported: true, exact: 4999, patch: 1, minor: 0, major: 0, none: 0 },
    ]);
    expect(getMatchedPackagePercentage(coverage)).toBe(100);
  });

  it('folds a different major from the exact counts into no match', () => {
    const coverage = report({
      ecosystem_coverage_summary: [
        {
          ecosystem: 'Java',
          supported: true,
          total: 6,
          exact_matches: 1,
          partial_matches: 4,
          unmatched: 1,
        },
      ],
      ecosystem_coverage_counts: [
        {
          ecosystem: 'Java',
          exact: 1,
          major: 1,
          major_higher: 1,
          major_lower: 1,
          none: 1,
          no_coverage: 1,
        },
      ],
    });

    expect(getEcosystemMatchCounts(coverage)).toEqual([
      { ecosystem: 'Java', supported: true, exact: 1, patch: 0, minor: 0, major: 1, none: 4 },
    ]);
  });

  it('reads an uneven patch and minor split from the exact counts', () => {
    const [java] = getEcosystemMatchCounts(
      report({
        ecosystem_coverage_summary: [
          {
            ecosystem: 'Java',
            supported: true,
            total: 650,
            exact_matches: 450,
            partial_matches: 110,
            unmatched: 90,
          },
        ],
        ecosystem_coverage_counts: [
          { ecosystem: 'Java', exact: 450, patch: 60, minor: 50, no_coverage: 90 },
        ],
      }),
    );

    expect(java).toMatchObject({ exact: 450, patch: 60, minor: 50, major: 0, none: 90 });
  });

  it('folds an unclassified partial bucket into no match', () => {
    const unclassified = report({
      total: 100,
      exact_matches: 60,
      partial_matches: 15,
      unmatched: 25,
      ecosystem_coverage_summary: [
        {
          ecosystem: 'Java',
          supported: true,
          total: 100,
          exact_matches: 60,
          partial_matches: 15,
          unmatched: 25,
        },
      ],
      ecosystem_coverage_counts: [{ ecosystem: 'Java', exact: 60, none: 15, no_coverage: 25 }],
    });

    expect(getReportMatchCounts(unclassified)).toEqual({
      exact: 60,
      patch: 0,
      minor: 0,
      major: 0,
      none: 40,
    });
    expect(getMatchedPackagePercentage(unclassified)).toBe(60);
  });
});
