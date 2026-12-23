import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';

import PackageRemediationsTab from './PackageRemediationsTab';
import type { PackageAdvisoryRemediation } from '../types';

const remediations: PackageAdvisoryRemediation[] = [
  {
    advisoryName: 'CVE-2022-40152',
    severity: 'Critical',
    lightwellRelease: '3.14.0.rhlw-00003',
    isLatest: true,
  },
  {
    advisoryName: 'CVE-2022-40151',
    severity: 'Important',
    lightwellRelease: '3.14.0.rhlw-00002',
    isLatest: false,
  },
];

const PACKAGE_PATH = '/lightwell/java-remediated/org.json.test/json-test';

const LocationProbe = () => {
  const location = useLocation();
  return (
    <output data-ouia-component-id='location'>{`${location.pathname}${location.search}`}</output>
  );
};

const renderTab = ({
  search = '',
  isLoading = false,
  isPlaceholderData = false,
  rows = remediations,
}: {
  search?: string;
  isLoading?: boolean;
  isPlaceholderData?: boolean;
  rows?: PackageAdvisoryRemediation[];
} = {}) =>
  render(
    <MemoryRouter initialEntries={[`${PACKAGE_PATH}${search}`]}>
      <PackageRemediationsTab
        name='json-test'
        version='3.14.0'
        remediations={rows}
        isLoading={isLoading}
        isPlaceholderData={isPlaceholderData}
        formatCopyText={(version) => `org.json.test:json-test:${version}`}
      />
      <LocationProbe />
    </MemoryRouter>,
  );

const bodyRows = () =>
  within(screen.getByRole('grid', { name: 'Remediations for: json-test 3.14.0' }))
    .getAllByRole('row')
    .slice(1);

it('lists each CVE with its severity, fixing release and the latest label', () => {
  renderTab();

  const rows = bodyRows();
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent('CVE-2022-40152');
  expect(within(rows[0]).getByText('Critical')).toBeInTheDocument();
  expect(within(rows[0]).getByText('3.14.0.rhlw-00003')).toBeInTheDocument();
  expect(within(rows[0]).getByText('Latest')).toBeInTheDocument();
  expect(within(rows[1]).getByText('Important')).toBeInTheDocument();
  expect(within(rows[1]).queryByText('Latest')).not.toBeInTheDocument();
});

it('opens the advisory drawer by setting the cve_id search param', async () => {
  renderTab();

  const link = screen.getByRole('button', { name: 'CVE-2022-40152' });
  expect(link).toHaveAttribute('aria-expanded', 'false');

  await userEvent.click(link);

  expect(screen.getByTestId('location')).toHaveTextContent(`${PACKAGE_PATH}?cve_id=CVE-2022-40152`);
  expect(screen.getByRole('button', { name: 'CVE-2022-40152' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

it('replaces the cve_id param when the drawer is already open', async () => {
  renderTab({ search: '?cve_id=CVE-2022-40151' });

  expect(screen.getByRole('button', { name: 'CVE-2022-40151' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );

  await userEvent.click(screen.getByRole('button', { name: 'CVE-2022-40152' }));

  expect(screen.getByTestId('location')).toHaveTextContent(`${PACKAGE_PATH}?cve_id=CVE-2022-40152`);
});

it('searches CVEs and releases', async () => {
  renderTab();

  await userEvent.type(screen.getByRole('textbox', { name: 'Search CVEs or releases' }), '40151');

  const rows = bodyRows();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toHaveTextContent('CVE-2022-40151');
});

it('filters by severity, and the empty state resets search and filters', async () => {
  const user = userEvent.setup();
  renderTab();

  await user.type(screen.getByRole('textbox', { name: 'Search CVEs or releases' }), '40152');
  // Filter panel → Severity → Important (no row matches both).
  const toggle = screen.getByRole('button', { name: 'Toggle filters' });
  if (toggle.getAttribute('aria-expanded') !== 'true') await user.click(toggle);
  await user.click(
    within(screen.getByRole('group', { name: 'Severity' })).getByRole('checkbox', {
      name: /Important/,
    }),
  );

  expect(screen.getByText('No remediations match the filter criteria')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Reset filters' }));

  expect(bodyRows()).toHaveLength(2);
  expect(screen.getByRole('textbox', { name: 'Search CVEs or releases' })).toHaveValue('');
});

it('shows skeleton rows instead of placeholder remediations from another version', () => {
  const { container } = renderTab({ isPlaceholderData: true });

  expect(screen.queryByText('CVE-2022-40152')).not.toBeInTheDocument();
  expect(container.querySelectorAll('tbody .pf-v6-c-skeleton').length).toBeGreaterThan(0);
});

it('shows an empty state when the version has no remediations', () => {
  renderTab({ rows: [] });

  expect(screen.getByText('No remediations')).toBeInTheDocument();
  expect(
    screen.getByText('No remediations are available for this package version.'),
  ).toBeInTheDocument();
  // True empty: nothing to search or filter.
  expect(
    screen.queryByRole('textbox', { name: 'Search CVEs or releases' }),
  ).not.toBeInTheDocument();
});

it('copies the install coordinate from the release label', async () => {
  const user = userEvent.setup();
  renderTab();

  // userEvent.setup() stubs the clipboard.
  await user.click(screen.getByRole('button', { name: '3.14.0.rhlw-00003' }));

  await expect(navigator.clipboard.readText()).resolves.toBe(
    'org.json.test:json-test:3.14.0.rhlw-00003',
  );
});
