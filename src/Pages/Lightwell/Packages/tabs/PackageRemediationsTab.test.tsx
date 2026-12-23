import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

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

it('renders advisory links that set the cve_id search param', () => {
  render(
    <MemoryRouter initialEntries={['/lightwell/java-remediated/org.json.test/json-test']}>
      <PackageRemediationsTab
        name='json-test'
        version='3.14.0'
        remediations={remediations}
        isLoading={false}
        isFetching={false}
        isPlaceholderData={false}
        formatCopyText={(version) => `org.json.test:json-test:${version}`}
      />
    </MemoryRouter>,
  );

  expect(screen.getByRole('link', { name: 'CVE-2022-40152' })).toHaveAttribute(
    'href',
    '/lightwell/java-remediated/org.json.test/json-test?cve_id=CVE-2022-40152',
  );
  expect(screen.getByText('Latest')).toBeInTheDocument();
  expect(screen.getByText('3.14.0.rhlw-00003')).toBeInTheDocument();
});

it('replaces the cve_id param when the drawer is already open', () => {
  render(
    <MemoryRouter
      initialEntries={['/lightwell/java-remediated/org.json.test/json-test?cve_id=CVE-2022-40151']}
    >
      <PackageRemediationsTab
        name='json-test'
        version='3.14.0'
        remediations={remediations}
        isLoading={false}
        isFetching={false}
        isPlaceholderData={false}
        formatCopyText={(version) => version}
      />
    </MemoryRouter>,
  );

  expect(screen.getByRole('link', { name: 'CVE-2022-40152' })).toHaveAttribute(
    'href',
    '/lightwell/java-remediated/org.json.test/json-test?cve_id=CVE-2022-40152',
  );
});

it('disables filters while displaying placeholder remediations', () => {
  render(
    <MemoryRouter initialEntries={['/lightwell/java-remediated/org.json.test/json-test']}>
      <PackageRemediationsTab
        name='json-test'
        version='2.12.0'
        remediations={remediations}
        isLoading={false}
        isFetching={true}
        isPlaceholderData={true}
        formatCopyText={(version) => version}
      />
    </MemoryRouter>,
  );

  expect(screen.getByRole('textbox', { name: 'Search CVEs or releases' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Release filter' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Severity filter' })).toBeDisabled();
});

it('copies the install coordinate from the release label', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/lightwell/java-remediated/org.json.test/json-test']}>
      <PackageRemediationsTab
        name='json-test'
        version='3.14.0'
        remediations={remediations}
        isLoading={false}
        isFetching={false}
        isPlaceholderData={false}
        formatCopyText={(version) => `org.json.test:json-test:${version}`}
      />
    </MemoryRouter>,
  );

  // userEvent.setup() stubs the clipboard.
  await user.click(screen.getByRole('button', { name: '3.14.0.rhlw-00003' }));

  await expect(navigator.clipboard.readText()).resolves.toBe(
    'org.json.test:json-test:3.14.0.rhlw-00003',
  );
});
