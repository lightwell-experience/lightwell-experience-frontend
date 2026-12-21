import { getCoverageImprovement } from './coverageImprovements';

const report = { covered_count: 750, total: 1000 };

it.each([
  [0, 750, 0],
  [749, 1, 75],
] as const)(
  'counts gains from an initial covered count of %i before rounding percentages',
  (initialCoveredCount, gain, initialPercentage) => {
    expect(getCoverageImprovement(report, initialCoveredCount)).toEqual({
      gain,
      initialPercentage,
      currentPercentage: 75,
    });
  },
);

it.each([
  [report, null],
  [report, undefined],
  [report, 750],
  [report, 751],
  [{ covered_count: 0, total: 0 }, 0],
] as const)(
  'returns no improvement for %o with an initial covered count of %s',
  (counts, initialCoveredCount) => {
    expect(getCoverageImprovement(counts, initialCoveredCount)).toBeNull();
  },
);
