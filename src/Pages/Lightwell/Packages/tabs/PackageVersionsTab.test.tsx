import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PackageVersionsTab from './PackageVersionsTab';

const latestReleases = [
  { version: '3.14.0', release: 'rhlw-00001', created_at: '2026-07-01T00:00:00Z' },
  { version: '2.12.0', release: 'rhlw-00002', created_at: '2026-06-18T00:00:00Z' },
];

const renderTab = (onVersionSelect = jest.fn()) =>
  render(
    <PackageVersionsTab
      currentVersion='3.14.0'
      versions={['3.14.0', '2.12.0', '1.0.0']}
      latestReleases={latestReleases}
      onVersionSelect={onVersionSelect}
    />,
  );

const bodyRows = () =>
  within(screen.getByRole('grid', { name: 'Available versions' }))
    .getAllByRole('row')
    .slice(1);

it('lists every version with its release date, in the given order', () => {
  renderTab();

  const rows = bodyRows();
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent('3.14.0');
  expect(rows[0]).toHaveTextContent('1 Jul 2026');
  expect(rows[1]).toHaveTextContent('2.12.0');
  expect(rows[1]).toHaveTextContent('18 Jun 2026');
  // No release date for this version.
  expect(rows[2]).toHaveTextContent('1.0.0');
  expect(rows[2]).toHaveTextContent('—');
});

it('marks the current version as selected instead of linking it', () => {
  renderTab();

  const [current] = bodyRows();
  expect(within(current).getByText('Selected')).toBeInTheDocument();
  expect(within(current).queryByRole('button', { name: '3.14.0' })).not.toBeInTheDocument();
  expect(screen.getAllByText('Selected')).toHaveLength(1);
});

it('selects another version from its link', async () => {
  const onVersionSelect = jest.fn();
  renderTab(onVersionSelect);

  await userEvent.click(screen.getByRole('button', { name: '2.12.0' }));

  expect(onVersionSelect).toHaveBeenCalledWith('2.12.0');
});

it('shows an empty state when there are no versions', () => {
  render(
    <PackageVersionsTab
      currentVersion=''
      versions={[]}
      latestReleases={[]}
      onVersionSelect={jest.fn()}
    />,
  );

  expect(screen.getByText('No versions available')).toBeInTheDocument();
});
