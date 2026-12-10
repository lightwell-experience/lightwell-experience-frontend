import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { useLightwellDemo } from 'Pages/Lightwell/LightwellDemoContext';
import {
  getLightwellAdvisories,
  type LightwellAdvisoryResponse,
} from 'services/Lightwell/AdvisoriesApi';
import { toLatestReleaseFixes, useLatestReleaseFixes } from './useLatestReleaseFixes';

jest.mock('services/Lightwell/AdvisoriesApi', () => ({
  LIGHTWELL_ADVISORIES_PATH: '/api/content-sources/v1/lightwell/advisories',
  getLightwellAdvisories: jest.fn(),
}));

jest.mock('Pages/Lightwell/LightwellDemoContext', () => ({
  useLightwellDemo: jest.fn(() => false),
}));

const mockedGetAdvisories = getLightwellAdvisories as jest.Mock;
const mockedUseLightwellDemo = useLightwellDemo as jest.Mock;

const advisory = (
  aliases: string[],
  severityScore: number,
  advisoryId = 'RHLW-2026-1',
): LightwellAdvisoryResponse =>
  ({
    advisory_id: advisoryId,
    aliases,
    upstream: aliases,
    severity_score: severityScore,
  }) as LightwellAdvisoryResponse;

describe('toLatestReleaseFixes', () => {
  it('counts each CVE once and keeps the higher severity score', () => {
    expect(
      toLatestReleaseFixes([
        advisory(['CVE-2024-0001', 'GHSA-1', 'CVE-2024-0002'], 8),
        advisory(['CVE-2024-0001', 'GHSA-2'], 9.4, 'RHLW-2026-2'),
        advisory(['GHSA-only'], 10, 'RHLW-2026-3'),
        advisory(['CVE-2024-0002', 'CVE-2024-0002'], 7.2, 'RHLW-2026-4'),
      ]),
    ).toEqual({
      total: 2,
      counts: { Critical: 1, Important: 1, Moderate: 0, Low: 0, None: 0 },
    });
  });

  it('counts a zero score as None', () => {
    expect(toLatestReleaseFixes([advisory(['CVE-2024-0001', 'GHSA-1'], 0)])).toEqual({
      total: 1,
      counts: { Critical: 0, Important: 0, Moderate: 0, Low: 0, None: 1 },
    });
  });
});

describe('useLatestReleaseFixes', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  const params = {
    repository: 'lightwell/java/remediated-demo',
    packageName: 'org.springframework:spring-core',
    packageVersion: '5.3.18',
  };

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockedGetAdvisories.mockReset();
    mockedGetAdvisories.mockResolvedValue({
      data: [advisory(['CVE-2022-22965'], 9.8)],
      meta: { count: 1, limit: 200, offset: 0 },
    });
    mockedUseLightwellDemo.mockReturnValue(false);
  });

  it('does not request demo advisories outside demo mode', async () => {
    renderHook(() => useLatestReleaseFixes(params), { wrapper });

    await waitFor(() => expect(mockedGetAdvisories).toHaveBeenCalled());
    expect(mockedGetAdvisories).toHaveBeenCalledWith({
      repository: 'lightwell/java/remediated-demo',
      package_name: 'org.springframework:spring-core',
      package_version: '5.3.18',
      latest_release: true,
      demo: false,
    });
  });

  it('requests demo advisories in demo mode', async () => {
    mockedUseLightwellDemo.mockReturnValue(true);

    const { result } = renderHook(() => useLatestReleaseFixes(params), { wrapper });

    await waitFor(() => expect(result.current.data?.total).toBe(1));
    expect(mockedGetAdvisories).toHaveBeenCalledWith({
      repository: 'lightwell/java/remediated-demo',
      package_name: 'org.springframework:spring-core',
      package_version: '5.3.18',
      latest_release: true,
      demo: true,
    });
  });
});
