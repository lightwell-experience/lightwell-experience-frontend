import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAppContext } from 'middleware/AppContext';
import StartupGate from './StartupGate';

jest.mock('middleware/AppContext', () => ({
  useAppContext: jest.fn(),
}));

const renderGate = (isFetchingPermissions: boolean) => {
  (useAppContext as jest.Mock).mockReturnValue({ isFetchingPermissions });

  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<StartupGate />}>
          <Route index element={<div>page content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
};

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
