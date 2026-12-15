import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { useLightwellDemo } from 'Pages/Lightwell/LightwellDemoContext';
import { getLightwellAdvisories } from 'services/Lightwell/AdvisoriesApi';
import { usePackageRemediations } from './usePackageRemediations';

jest.mock('services/Lightwell/AdvisoriesApi', () => ({
  LIGHTWELL_ADVISORIES_PATH: '/api/content-sources/v1/lightwell/advisories',
  getLightwellAdvisories: jest.fn(),
}));

jest.mock('Pages/Lightwell/LightwellDemoContext', () => ({
  useLightwellDemo: jest.fn(() => false),
}));

const mockedGetAdvisories = getLightwellAdvisories as jest.Mock;
const mockedUseLightwellDemo = useLightwellDemo as jest.Mock;

const params = {
  name: 'spring-core',
  group: 'org.springframework',
  ecosystem: 'maven' as const,
  version: '5.3.18',
  repository: 'lightwell/java/remediated-demo',
};

describe('usePackageRemediations', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockedGetAdvisories.mockReset();
    mockedGetAdvisories.mockResolvedValue({
      data: [],
      meta: { count: 0, limit: 200, offset: 0 },
    });
    mockedUseLightwellDemo.mockReturnValue(false);
  });

  it('does not request demo advisories outside demo mode', async () => {
    renderHook(() => usePackageRemediations(params), { wrapper });

    await waitFor(() => expect(mockedGetAdvisories).toHaveBeenCalled());
    expect(mockedGetAdvisories).toHaveBeenCalledWith({
      repository: 'lightwell/java/remediated-demo',
      package_name: 'org.springframework:spring-core',
      package_version: '5.3.18',
      demo: false,
    });
  });

  it('requests demo advisories in demo mode', async () => {
    mockedUseLightwellDemo.mockReturnValue(true);

    renderHook(() => usePackageRemediations(params), { wrapper });

    await waitFor(() => expect(mockedGetAdvisories).toHaveBeenCalled());
    expect(mockedGetAdvisories).toHaveBeenCalledWith({
      repository: 'lightwell/java/remediated-demo',
      package_name: 'org.springframework:spring-core',
      package_version: '5.3.18',
      demo: true,
    });
  });
});
