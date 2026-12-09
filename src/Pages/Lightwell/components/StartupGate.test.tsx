import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAppContext } from 'middleware/AppContext';
import { getLightwellBrowserRepositories } from 'services/Content/ContentApi';
import StartupGate from './StartupGate';

jest.mock('middleware/AppContext', () => ({
  useAppContext: jest.fn(),
}));

jest.mock('services/Content/ContentApi', () => ({
  getLightwellBrowserRepositories: jest.fn(() =>
    Promise.resolve({ data: [], meta: { count: 0, limit: 0, offset: 0 } }),
  ),
}));

const renderGate = (isFetchingPermissions: boolean, initialEntry = '/') => {
  (useAppContext as jest.Mock).mockReturnValue({ isFetchingPermissions });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<StartupGate />}>
            <Route index element={<div>page content</div>} />
            <Route path='lightwell' element={<div>lightwell content</div>} />
            <Route path='lightwell/*' element={<div>nested content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  (getLightwellBrowserRepositories as jest.Mock).mockClear();
});

it('keeps the layout surface mounted and withholds nested routes while permissions load', () => {
  renderGate(true);

  expect(screen.getByRole('status', { name: 'Loading Lightwell' })).toBeInTheDocument();
  expect(screen.queryByText('page content')).not.toBeInTheDocument();
});

it('renders nested routes once permissions resolve', () => {
  renderGate(false);

  expect(screen.getByText('page content')).toBeInTheDocument();
  expect(screen.queryByRole('status', { name: 'Loading Lightwell' })).not.toBeInTheDocument();
});

it('prefetches the repositories list while permissions load on the repositories route', async () => {
  renderGate(true, '/lightwell');

  await waitFor(() => expect(getLightwellBrowserRepositories).toHaveBeenCalledTimes(1));
});

it('does not prefetch repositories on a nested route', () => {
  renderGate(true, '/lightwell/some-repo/some-package');

  expect(getLightwellBrowserRepositories).not.toHaveBeenCalled();
});
