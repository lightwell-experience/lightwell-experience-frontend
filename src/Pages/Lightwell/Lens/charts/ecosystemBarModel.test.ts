import { defaultCoverageReportItem } from 'testingHelpers';
import { getEcosystemChartModel, getPartialBreakdown } from './ecosystemBarModel';

const pct = {
  ecosystem: 'Java',
  exact: 60,
  major: 5,
  minor: 10,
  patch: 20,
  major_higher: 2.5,
  major_lower: 2.5,
  none: 0,
  no_coverage: 0,
};

describe('getPartialBreakdown', () => {
  it('lists each level in ring order with its count and share of the ecosystem', () => {
    // Shares 20 / 10 / 5 / 5 of the ecosystem split 16 partial packages 8 / 4 / 2 / 2.
    expect(getPartialBreakdown(pct, 16)).toEqual([
      { status: 'patch', value: 8, share: 20 },
      { status: 'minor', value: 4, share: 10 },
      { status: 'major', value: 2, share: 5 },
      // none + major_higher + major_lower (LWLP-5925)
      { status: 'differentMajor', value: 2, share: 5 },
    ]);
  });

  it('keeps the counts summing to the partial count when shares do not divide evenly', () => {
    const uneven = {
      ...pct,
      patch: 14.3,
      minor: 14.3,
      major: 14.3,
      none: 28.5,
      major_higher: 0,
      major_lower: 0,
    };
    const counts = getPartialBreakdown(uneven, 7).map(({ value }) => value);
    expect(counts.reduce((total, value) => total + value, 0)).toBe(7);
  });
});

describe('getEcosystemChartModel', () => {
  it('attaches the breakdown to partial bars only when percentages exist', () => {
    const [first] = defaultCoverageReportItem.ecosystem_coverage_summary;
    const without = getEcosystemChartModel(defaultCoverageReportItem);
    expect(without.partialPackages.every((bar) => bar.breakdown == null)).toBe(true);

    const withPct = getEcosystemChartModel({
      ...defaultCoverageReportItem,
      ecosystem_coverage_percentages: [{ ...pct, ecosystem: first.ecosystem }],
    });
    const partial = withPct.partialPackages.find((bar) => bar.x === first.ecosystem);
    expect(partial?.breakdown?.map(({ status }) => status)).toEqual([
      'patch',
      'minor',
      'major',
      'differentMajor',
    ]);
    expect(withPct.exactPackages.every((bar) => bar.breakdown == null)).toBe(true);
  });
});
