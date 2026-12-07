import { renderHook } from '@testing-library/react';

import { useBeaconGlobalStatisticsQuery } from 'services/Lightwell/BeaconQueries';
import { getMockBeaconGlobalStatistics } from 'Pages/Lightwell/mockBeaconGlobalStatistics';

import { useBeaconTrends } from './useBeaconTrends';

jest.mock('services/Lightwell/BeaconQueries', () => ({
  useBeaconGlobalStatisticsQuery: jest.fn(),
}));

const query = useBeaconGlobalStatisticsQuery as jest.Mock;

afterEach(() => query.mockReset());

describe('useBeaconTrends', () => {
  it('queries the given customer', () => {
    query.mockReturnValue({ data: undefined });

    renderHook(() => useBeaconTrends('CID-01'));

    expect(query).toHaveBeenCalledWith('CID-01');
  });

  it('has no data while the request is loading or has failed', () => {
    query.mockReturnValue({ data: undefined });

    const { result } = renderHook(() => useBeaconTrends('CID-01'));

    expect(result.current.data).toBeUndefined();
  });

  it('maps the response to chart series', () => {
    query.mockReturnValue({ data: getMockBeaconGlobalStatistics() });

    const { result } = renderHook(() => useBeaconTrends('CID-01'));

    expect(result.current.data?.metrics.map((metric) => metric.id)).toEqual([
      'network',
      'shared-vulnerabilities',
      'shared-packages',
    ]);
    expect(result.current.data?.months.length).toBeGreaterThan(0);
  });

  it('keeps the same trends object while the response is unchanged', () => {
    const statistics = getMockBeaconGlobalStatistics();
    query.mockReturnValue({ data: statistics });

    const { result, rerender } = renderHook(() => useBeaconTrends('CID-01'));
    const first = result.current.data;
    rerender();

    expect(result.current.data).toBe(first);
  });
});
