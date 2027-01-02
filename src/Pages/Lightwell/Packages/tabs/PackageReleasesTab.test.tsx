import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PackageReleasesTab from './PackageReleasesTab';
import type { PackageCoordinate } from '../types';

const packageCoordinate: PackageCoordinate = {
  name: 'json-test',
  group: 'org.json.test',
  ecosystem: 'maven',
};

const builds = [
  { version: '3.14.0', release: 'rhlw-00001', created_at: '2026-07-01T00:00:00Z' },
  { version: '3.14.0', release: 'rhlw-00003', created_at: '2026-07-03T00:00:00Z' },
  { version: '3.14.0', release: '', created_at: '2026-06-30T00:00:00Z' },
  { version: '3.14.0', release: 'rhlw-00002', created_at: '2026-07-02T00:00:00Z' },
];

const bodyRows = () =>
  within(screen.getByRole('grid', { name: 'Releases for 3.14.0' }))
    .getAllByRole('row')
    .slice(1);

it('lists releases newest first, skipping builds without a release', () => {
  render(
    <PackageReleasesTab version='3.14.0' builds={builds} packageCoordinate={packageCoordinate} />,
  );

  const rows = bodyRows();
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent('3.14.0.rhlw-00003');
  expect(rows[0]).toHaveTextContent('3 Jul 2026');
  expect(rows[1]).toHaveTextContent('3.14.0.rhlw-00002');
  expect(rows[2]).toHaveTextContent('3.14.0.rhlw-00001');
});

it('labels only the newest release as latest', () => {
  render(
    <PackageReleasesTab version='3.14.0' builds={builds} packageCoordinate={packageCoordinate} />,
  );

  const rows = bodyRows();
  expect(within(rows[0]).getByText('Latest')).toBeInTheDocument();
  expect(screen.getAllByText('Latest')).toHaveLength(1);
});

it('copies the install coordinate from a release label', async () => {
  const user = userEvent.setup();
  render(
    <PackageReleasesTab version='3.14.0' builds={builds} packageCoordinate={packageCoordinate} />,
  );

  // userEvent.setup() stubs the clipboard.
  await user.click(screen.getByRole('button', { name: '3.14.0.rhlw-00003' }));

  await expect(navigator.clipboard.readText()).resolves.toContain('3.14.0.rhlw-00003');
});

it('shows skeleton rows while loading', () => {
  render(
    <PackageReleasesTab
      version='3.14.0'
      builds={[]}
      packageCoordinate={packageCoordinate}
      isLoading
    />,
  );

  expect(screen.queryByText('No releases for this version')).not.toBeInTheDocument();
  const grid = screen.getByRole('grid', { name: 'Releases for 3.14.0' });
  expect(grid.querySelectorAll('tbody tr .pf-v6-c-skeleton').length).toBeGreaterThan(0);
});

it('shows an empty state when the version has no releases', () => {
  render(
    <PackageReleasesTab
      version='3.14.0'
      builds={[{ version: '3.14.0', release: '', created_at: '2026-07-01T00:00:00Z' }]}
      packageCoordinate={packageCoordinate}
    />,
  );

  expect(screen.getByText('No releases for this version')).toBeInTheDocument();
  expect(screen.getByText(/Select a different version to see its releases/)).toBeInTheDocument();
});
