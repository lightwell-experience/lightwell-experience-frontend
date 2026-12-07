import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import * as api from './BeaconApi';
import { BEACON_GLOBAL_STATISTICS_KEY, useBeaconGlobalStatisticsQuery } from './BeaconQueries';

jest.mock('./BeaconApi');
const mockedApi = api as jest.Mocked<typeof api>;

const statistics = {
  total_vulnerabilities: [{ month: 11, global_count: 40, cid_count: 5 }],
  shared_vulnerabilities: [{ month: 11, cid_count: 2 }],
  shared_packages: [{ month: 11, cid_count: 1 }],
};

const makeWrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, queryClient };
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('useBeaconGlobalStatisticsQuery', () => {
  it('does not request anything until a customer is selected', () => {
    const { wrapper } = makeWrapper();

    const { result } = renderHook(() => useBeaconGlobalStatisticsQuery(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedApi.getBeaconGlobalStatistics).not.toHaveBeenCalled();
  });

  it('requests the selected customer with the abort signal', async () => {
    mockedApi.getBeaconGlobalStatistics.mockResolvedValue(statistics);
    const { wrapper } = makeWrapper();

    const { result } = renderHook(() => useBeaconGlobalStatisticsQuery('CID-01'), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(statistics));
    expect(mockedApi.getBeaconGlobalStatistics).toHaveBeenCalledWith(
      'CID-01',
      expect.any(AbortSignal),
    );
  });

  it('caches per customer, so switching customers refetches', async () => {
    mockedApi.getBeaconGlobalStatistics.mockResolvedValue(statistics);
    const { wrapper, queryClient } = makeWrapper();

    const { result, rerender } = renderHook(
      ({ customerId }) => useBeaconGlobalStatisticsQuery(customerId),
      { wrapper, initialProps: { customerId: 'CID-01' } },
    );
    await waitFor(() => expect(result.current.data).toEqual(statistics));

    rerender({ customerId: 'CID-214' });

    await waitFor(() =>
      expect(mockedApi.getBeaconGlobalStatistics).toHaveBeenLastCalledWith(
        'CID-214',
        expect.any(AbortSignal),
      ),
    );
    expect(queryClient.getQueryData([BEACON_GLOBAL_STATISTICS_KEY, 'CID-01'])).toEqual(statistics);
  });

  it('carries the title the app-level error handler turns into a toast', () => {
    const { wrapper, queryClient } = makeWrapper();

    renderHook(() => useBeaconGlobalStatisticsQuery('CID-01'), { wrapper });

    const query = queryClient.getQueryCache().find({
      queryKey: [BEACON_GLOBAL_STATISTICS_KEY, 'CID-01'],
    });
    expect(query?.meta).toMatchObject({ title: 'Error loading Beacon trends' });
  });
});
