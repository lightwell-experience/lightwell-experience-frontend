import { formatMetricsCount } from './metrics-unit';

describe('formatMetricsCount', () => {
  const unit = { one: 'package', other: 'packages' };

  it('picks the singular for 1 and the plural otherwise', () => {
    expect(formatMetricsCount(1, unit)).toBe('1 package');
    expect(formatMetricsCount(0, unit)).toBe('0 packages');
    expect(formatMetricsCount(60, unit)).toBe('60 packages');
  });

  it('uses a single-word unit for every count', () => {
    expect(formatMetricsCount(1, 'CVEs')).toBe('1 CVEs');
  });

  it('returns the bare number without a unit', () => {
    expect(formatMetricsCount(7)).toBe('7');
  });
});
