import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Beacon from './Beacon';
import { buildPackageRow } from './utils/packageTableRows';
import { summarizePackages } from './utils/summarizePackages';
import { getAddressedPackageIds, packageIdentity } from './utils/addressedPackages';
import { BEACON_WORKFLOW, type Vulnerability } from './types';
import type { BeaconPackageIdentity, BeaconPagination } from 'services/Lightwell/BeaconApi';

const buildPackageRows = (records: Vulnerability[]) =>
  summarizePackages(records).map(buildPackageRow);
import { ReactQueryTestWrapper } from 'testingHelpers';

jest.mock('@scalprum/react-core', () => ({
  useRemoteHook: jest.fn(),
}));

jest.mock('@unleash/proxy-client-react', () => ({
  useFlag: jest.fn(() => true),
}));

jest.mock('Hooks/Lightwell/navigation/useLightwellRootPath', () => ({
  useLightwellRootPath: jest.fn(() => '/lightwell'),
}));

jest.mock('@redhat-cloud-services/frontend-components/useChrome', () => ({
  useChrome: () => ({
    requestPdf: jest.fn(),
  }),
}));

// config/setupAfterEnv.ts mocks useDebounce as identity. Keep that by default, but let a test opt
// into the real debounce (the real hook is always called so hook order stays stable).
const mockDebounce = { isReal: false };
jest.mock('Hooks/useDebounce', () => {
  const actual = jest.requireActual('Hooks/useDebounce').default;
  return {
    __esModule: true,
    default: <T,>(value: T, delay?: number): T => {
      const debounced = actual(value, delay);
      return mockDebounce.isReal ? debounced : value;
    },
  };
});

jest.mock('./hooks/useBeaconData', () => ({
  useBeaconData: jest.fn(),
}));

jest.mock('./hooks/useBeaconExport', () => ({
  useBeaconExport: jest.fn(() => ({
    isBusy: false,
    items: [
      { id: 'csv', children: 'Export as CSV' },
      { id: 'json', children: 'Export as JSON' },
      { id: 'pdf', children: 'Export as PDF' },
    ],
  })),
}));

jest.mock('services/Lightwell/CustomerQueries', () => ({
  useCustomerIdsQuery: jest.fn(),
}));

jest.mock('services/Lightwell/BeaconQueries', () => ({
  useBeaconGlobalStatisticsQuery: jest.fn(),
  useBeaconStatusQuery: jest.fn(),
  useBeaconPackagesQuery: jest.fn(),
  useBeaconPackageVulnerabilitiesQuery: jest.fn(),
  useLtwlsuptTicketIdsQuery: jest.fn(),
}));

import { useBeaconData } from './hooks/useBeaconData';
import { useCustomerIdsQuery } from 'services/Lightwell/CustomerQueries';
import {
  useBeaconGlobalStatisticsQuery,
  useBeaconStatusQuery,
  useBeaconPackagesQuery,
  useBeaconPackageVulnerabilitiesQuery,
  useLtwlsuptTicketIdsQuery,
} from 'services/Lightwell/BeaconQueries';
import { mockVulnerabilities } from '../mockVulnerabilities';
import { getMockBeaconGlobalStatistics } from '../mockBeaconGlobalStatistics';

const mockPackageDetailSource = jest.fn();

const mockBeaconData = {
  vulnerabilities: mockVulnerabilities,
  meta: {
    count: mockVulnerabilities.length,
    criticalCount: mockVulnerabilities.filter((v) => v.severity === 'Critical').length,
    statusCounts: Object.fromEntries(
      mockVulnerabilities.reduce<Map<string, number>>((counts, vulnerability) => {
        counts.set(vulnerability.status, (counts.get(vulnerability.status) ?? 0) + 1);
        return counts;
      }, new Map()),
    ),
  },
};

const renderBeacon = () =>
  render(
    <ReactQueryTestWrapper>
      <Beacon />
    </ReactQueryTestWrapper>,
  );

const selectCustomer = async (customerId: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Select customer ID' }));
  await user.click(await screen.findByRole('menuitem', { name: customerId }));
  return user;
};

beforeEach(() => {
  // Simulate a ≥2xl viewport so the filter drawer is inline and open by default.
  // JSDOM doesn't apply CSS, so we need a matchMedia mock for useLwBreakpoint.
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn(() => ({
      matches: true,
      media: '',
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });

  (useCustomerIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['CID-01', 'CID-214'],
  });

  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: false,
    isPlaceholderData: false,
    isError: false,
    error: null,
    data: mockBeaconData,
  });

  (useLtwlsuptTicketIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['batch-1', 'batch-2'],
  });

  mockPackageDetailSource.mockReturnValue({ data: mockBeaconData });
  (useBeaconPackagesQuery as jest.Mock).mockImplementation(
    (customerId, filters, { limit, offset }: BeaconPagination, allAddressed) => {
      if (!customerId) return {};
      const result = (useBeaconData as jest.Mock).getMockImplementation()?.(customerId, filters);
      const detailSource = mockPackageDetailSource();
      const eligible =
        allAddressed && getAddressedPackageIds(detailSource.data?.vulnerabilities ?? []);
      const packages = summarizePackages(
        (result?.data?.vulnerabilities ?? []).filter(
          (v: Vulnerability) => !eligible || eligible.has(packageIdentity(v)),
        ),
      );
      return {
        data: {
          packages: packages.slice(offset, offset + limit),
          count: packages.length,
          summary: result?.data?.meta,
        },
      };
    },
  );
  (useBeaconPackageVulnerabilitiesQuery as jest.Mock).mockImplementation(
    (_customerId, pkg: BeaconPackageIdentity | undefined, { limit, offset }: BeaconPagination) => {
      if (!pkg) return {};
      const order = [
        ...BEACON_WORKFLOW.statuses,
        BEACON_WORKFLOW.onHold,
        BEACON_WORKFLOW.unremediated,
      ];
      const records: Vulnerability[] = (mockPackageDetailSource().data?.vulnerabilities ?? [])
        .filter((v: Vulnerability) => packageIdentity(v) === packageIdentity(pkg))
        .sort(
          (a: Vulnerability, b: Vulnerability) => order.indexOf(a.status) - order.indexOf(b.status),
        );
      return {
        data: {
          vulnerabilities: records.slice(offset, offset + limit),
          count: records.length,
          summary: summarizePackages(records)[0],
        },
      };
    },
  );

  (useBeaconStatusQuery as jest.Mock).mockReturnValue({
    data: '10-02-2026 08:00',
  });

  (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({
    data: getMockBeaconGlobalStatistics(),
  });
});

it('shows when beacon data was last updated under the page title', async () => {
  renderBeacon();

  expect(
    screen.getByText(/Track your Lightwell submissions from initial review to fix availability/),
  ).toHaveTextContent('Last updated: 10-02-2026 08:00');
});

it('omits the last updated time until a sync has completed', async () => {
  (useBeaconStatusQuery as jest.Mock).mockReturnValue({ data: undefined });

  renderBeacon();

  expect(
    screen.getByText('Track your Lightwell submissions from initial review to fix availability.'),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Last updated:/)).not.toBeInTheDocument();
});

it('shows an empty state until a customer is selected', async () => {
  renderBeacon();

  await waitFor(() => {
    expect(
      screen.getByText('Select a customer ID to view their Lightwell submissions.'),
    ).toBeInTheDocument();
  });

  expect(
    screen.queryByRole('list', { name: 'Vulnerability status summary' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Loading status summary')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Select customer ID' })).toBeInTheDocument();
});

it('does not show the pipeline stepper until a customer is selected', async () => {
  renderBeacon();

  await waitFor(() => {
    expect(
      screen.getByText('Select a customer ID to view their Lightwell submissions.'),
    ).toBeInTheDocument();
  });

  expect(screen.queryByLabelText('Submission pipeline metrics')).not.toBeInTheDocument();
});

it('shows neither the empty state nor the stepper while the customer list loads', () => {
  (useCustomerIdsQuery as jest.Mock).mockReturnValue({ isLoading: true, data: undefined });
  renderBeacon();

  expect(
    screen.queryByText('Select a customer ID to view their Lightwell submissions.'),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Submission pipeline metrics')).not.toBeInTheDocument();
});

it('moves the pipeline stepper beside the donut once a customer is selected', async () => {
  renderBeacon();
  await selectCustomer('CID-01');

  await waitFor(() => {
    expect(screen.getByRole('list', { name: 'Vulnerability status summary' })).toBeInTheDocument();
  });

  const stepper = screen.getByLabelText('Submission pipeline metrics');
  const row = stepper.closest('.lw-c-page-header-chrome-slots') as HTMLElement;
  expect(row.querySelector('.lw-c-metrics-donut-chart')).toBeInTheDocument();
  // Stretch, so the unhydrated stepper spans its slot instead of shrinking to its icons.
  expect(stepper.closest('.lw-c-page-header-chrome-slot')).toHaveStyle({ alignItems: 'stretch' });
});

it('preselects the customer when only one is available', async () => {
  (useCustomerIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['CID-01'],
  });

  renderBeacon();

  await waitFor(() => {
    expect(screen.getByRole('list', { name: 'Vulnerability status summary' })).toBeInTheDocument();
  });

  expect(screen.getByRole('button', { name: 'CID-01' })).toBeInTheDocument();
  expect(screen.getByText('JNDI injection via crafted log message')).toBeInTheDocument();
});

it('renders the beacon page with status summary and vulnerability table', async () => {
  renderBeacon();
  await selectCustomer('CID-01');

  await waitFor(() => {
    expect(screen.getByRole('list', { name: 'Vulnerability status summary' })).toBeInTheDocument();
  });
  expect(screen.getByText('Duplicate')).toBeInTheDocument();
  expect(screen.getByText('Tracking under LTWL-5717 [Submitted]')).toBeInTheDocument();

  const summaryDonut = document.querySelector('.lw-c-metrics-donut-chart') as HTMLElement;
  expect(summaryDonut).toBeInTheDocument();
  expect(within(summaryDonut).getByText(String(mockBeaconData.meta.count))).toBeInTheDocument();
  expect(within(summaryDonut).getByText('Total')).toBeInTheDocument();

  const countOf = (status: string) => mockVulnerabilities.filter((v) => v.status === status).length;
  const onHold = countOf('On Hold');
  const noRemediation = countOf('Unremediated');
  const inPipeline = mockVulnerabilities.length - onHold - noRemediation;
  const summaryLegend = within(summaryDonut).getByRole('list', {
    name: 'Vulnerability status summary',
  });
  expect(
    within(summaryLegend)
      .getAllByRole('listitem')
      .map((row) => row.textContent),
  ).toEqual([
    `On Hold: ${onHold}`,
    `No remediation: ${noRemediation}`,
    `In Pipeline: ${inPipeline}`,
  ]);

  const filters = screen.getByRole('form', { name: 'Filter categories' });
  const filterNetwork = within(filters as HTMLElement).getByText('Available in Lightwell Network');
  const filterOnHold = within(filters as HTMLElement).getByText('On Hold');
  const filterNoRemediation = within(filters as HTMLElement).getByText('No remediation');
  expect(
    filterNetwork.compareDocumentPosition(filterOnHold) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    filterOnHold.compareDocumentPosition(filterNoRemediation) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();

  expect(screen.getByLabelText('Submission pipeline metrics')).not.toHaveTextContent('On Hold');
  expect(screen.getByText('JNDI injection via crafted log message')).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Vulnerability Key' })).not.toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Filter categories' })).toBeInTheDocument();
  expect(screen.getByText('Customer ID')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'CID-01' })).toBeInTheDocument();
});

it('shows support ticket IDs from the dedicated API instead of vulnerability rows', async () => {
  (useLtwlsuptTicketIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['api-ticket'],
  });

  renderBeacon();
  await selectCustomer('CID-01');

  const filterPanel = await waitFor(() => {
    const panel = screen.getByRole('form', { name: 'Filter categories' });
    expect(panel).toBeInTheDocument();
    return panel;
  });
  expect(within(filterPanel).getByText('api-ticket')).toBeInTheDocument();
  expect(within(filterPanel).queryByText('batch-1')).not.toBeInTheDocument();
  expect(within(filterPanel).queryByText('batch-2')).not.toBeInTheDocument();
});

it('clears every filter when the customer changes', async () => {
  renderBeacon();
  const user = await selectCustomer('CID-01');

  const filterPanel = await waitFor(() => {
    const panel = screen.getByRole('form', { name: 'Filter categories' });
    expect(panel).toBeInTheDocument();
    expect(within(panel).getByText('batch-1')).toBeInTheDocument();
    return panel;
  });

  await user.click(within(filterPanel).getByText('batch-1'));
  await user.click(within(filterPanel).getByText('Critical'));
  expect(within(filterPanel).getByRole('checkbox', { name: /batch-1/i })).toBeChecked();
  expect(within(filterPanel).getByRole('checkbox', { name: /critical/i })).toBeChecked();

  await user.click(screen.getByRole('button', { name: 'CID-01' }));
  await user.click(await screen.findByRole('menuitem', { name: 'CID-214' }));

  expect(screen.getByRole('button', { name: 'CID-214' })).toBeInTheDocument();
  expect(within(filterPanel).getByRole('checkbox', { name: /batch-1/i })).not.toBeChecked();
  expect(within(filterPanel).getByRole('checkbox', { name: /critical/i })).not.toBeChecked();
  expect(
    (useBeaconData as jest.Mock).mock.calls
      .filter(([customerId]) => customerId === 'CID-214')
      .every(([, filters]) => !filters?.ltwlsuptTicketIds?.length && !filters?.severities?.length),
  ).toBe(true);
});

it('sorts by Last Updated through the API and leaves unsupported columns unsortable', async () => {
  renderBeacon();
  const user = await selectCustomer('CID-01');
  const lastSort = () => (useBeaconData as jest.Mock).mock.lastCall?.[3];

  expect(lastSort()).toBeUndefined();
  expect(screen.queryByRole('button', { name: 'Title' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Last Updated' }));
  expect(lastSort()).toEqual({ sortBy: 'last_updated', direction: 'asc' });

  await user.click(screen.getByRole('button', { name: 'Last Updated' }));
  expect(lastSort()).toEqual({ sortBy: 'last_updated', direction: 'desc' });
});

it('keeps the API order of a sorted page instead of re-sorting it client-side', async () => {
  // The order the API returns for vulnerability_id:asc — it compares the prefix bytewise, so
  // "GHSA-23hp-…" precedes "GHSA-9wq2-…", while a numeric-aware client compare would swap them.
  const apiOrder = ['GHSA-23hp-wwx7-mc4q', 'GHSA-9wq2-fj8c-hrvm', 'CVE-2026-0001'];
  const vulnerabilities = apiOrder.map((vulnerabilityId, index) => ({
    ...mockVulnerabilities[index],
    uuid: `uuid-${vulnerabilityId}`,
    vulnerabilityId,
  }));
  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: false,
    isPlaceholderData: false,
    isError: false,
    error: null,
    data: { ...mockBeaconData, vulnerabilities, meta: { ...mockBeaconData.meta, count: 3 } },
  });

  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Vulnerability ID' }));

  expect((useBeaconData as jest.Mock).mock.lastCall?.[3]).toEqual({
    sortBy: 'vulnerability_id',
    direction: 'asc',
  });
  const renderedOrder = within(screen.getByRole('grid'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => apiOrder.find((id) => within(row).queryByText(id)));
  expect(renderedOrder).toEqual(apiOrder);
});

it('puts the SLA help trigger beside the Beacon heading and opens the SLA popover', async () => {
  (useCustomerIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['CID-01'],
  });

  renderBeacon();

  const heading = await screen.findByRole('heading', { name: 'Beacon' });
  const slaHelp = screen.getByRole('button', { name: 'SLA help' });
  expect(heading.parentElement).toContainElement(slaHelp);

  await userEvent.click(slaHelp);
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

it('keeps the status summary donut slot while metrics are loading', async () => {
  (useCustomerIdsQuery as jest.Mock).mockReturnValue({
    isLoading: false,
    data: ['CID-01'],
  });
  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: true,
    isError: false,
    error: null,
    data: undefined,
  });

  renderBeacon();

  await waitFor(() => {
    expect(screen.getByText('Loading status summary')).toBeInTheDocument();
  });

  expect(document.querySelector('.lw-c-loaded.lw-m-loading')).toBeInTheDocument();
  expect(document.querySelectorAll('.pf-v6-c-skeleton').length).toBeGreaterThan(0);
  expect(screen.getByText('Loading status summary')).toBeInTheDocument();
  expect(document.querySelector('.lw-c-metrics-donut-chart')).not.toBeInTheDocument();
  expect(screen.queryByText('Total')).not.toBeInTheDocument();

  // The stepper is already mounted (unhydrated, stretched) in the donut's row while data loads.
  const loadingStepper = screen.getByLabelText('Submission pipeline metrics');
  expect(loadingStepper).toHaveClass('lw-m-unhydrated');
  expect(loadingStepper.closest('.lw-c-page-header-chrome-slots')).toContainElement(
    screen.getByText('Loading status summary'),
  );

  expect(screen.getByText('Beacon')).toBeInTheDocument();
  expect(screen.getByText('Customer ID')).toBeInTheDocument();
  expect(screen.getByText('Filters')).toBeInTheDocument();
});

const emptyBeaconData = {
  vulnerabilities: [],
  meta: { count: 0, criticalCount: 0, statusCounts: {} },
};

it('hides the filters, table headers and Export when the customer has no data', async () => {
  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: false,
    isError: false,
    error: null,
    data: emptyBeaconData,
  });

  renderBeacon();
  await selectCustomer('CID-01');

  expect(await screen.findByText('No submissions yet')).toBeInTheDocument();
  expect(screen.queryByRole('form', { name: 'Filter categories' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('textbox', { name: 'Filter vulnerabilities by ID, key, package, or title' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('grid', { name: 'Vulnerability tracking table' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
  // The customer selector stays available so the user can switch customers.
  expect(screen.getByRole('button', { name: 'CID-01' })).toBeInTheDocument();
});

it('keeps the filters, table headers and Export when filters narrow the results to zero', async () => {
  (useBeaconData as jest.Mock).mockImplementation(
    (_customerId: string, filters?: { severities?: string[] }) => ({
      isLoading: false,
      isError: false,
      error: null,
      data: filters?.severities?.length ? emptyBeaconData : mockBeaconData,
    }),
  );

  renderBeacon();
  const user = await selectCustomer('CID-01');

  const filterPanel = await screen.findByRole('form', { name: 'Filter categories' });
  await user.click(within(filterPanel).getByText('Critical'));

  expect(await screen.findByText('No results match the current filters')).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Filter categories' })).toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'Vulnerability tracking table' })).toBeInTheDocument();
  // Nothing to export at 0 rows, filtered or not.
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(await screen.findByText(mockVulnerabilities[0].vulnerabilityId)).toBeInTheDocument();
});

it('keeps the filtered view, not "No submissions yet", while Reset refetches (placeholder data)', async () => {
  let isRefetchingAfterReset = false;
  (useBeaconData as jest.Mock).mockImplementation(
    (_customerId: string, filters?: { severities?: string[] }) => {
      if (filters?.severities?.length) {
        return {
          isLoading: false,
          isPlaceholderData: false,
          isError: false,
          error: null,
          data: emptyBeaconData,
        };
      }
      // Filters cleared: react-query keeps the previous (empty) response as placeholder data
      // until the unfiltered refetch lands.
      return {
        isLoading: false,
        isPlaceholderData: isRefetchingAfterReset,
        isError: false,
        error: null,
        data: isRefetchingAfterReset ? emptyBeaconData : mockBeaconData,
      };
    },
  );

  renderBeacon();
  const user = await selectCustomer('CID-01');

  const filterPanel = await screen.findByRole('form', { name: 'Filter categories' });
  await user.click(within(filterPanel).getByText('Critical'));
  expect(await screen.findByText('No results match the current filters')).toBeInTheDocument();

  isRefetchingAfterReset = true;
  await user.click(screen.getByRole('button', { name: 'Reset filters' }));

  expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'Filter categories' })).toBeInTheDocument();
  expect(
    screen.getByRole('textbox', { name: 'Filter vulnerabilities by ID, key, package, or title' }),
  ).toBeInTheDocument();
  // Placeholder rows still carry the previous 0 count, so there is nothing to export yet.
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
});

it('does not count a 1-character search as an applied filter', async () => {
  let isDatasetEmpty = false;
  (useBeaconData as jest.Mock).mockImplementation(() => ({
    isLoading: false,
    isPlaceholderData: false,
    isError: false,
    error: null,
    data: isDatasetEmpty ? emptyBeaconData : mockBeaconData,
  }));

  renderBeacon();
  const user = await selectCustomer('CID-01');
  const searchName = 'Filter vulnerabilities by ID, key, package, or title';
  const search = await screen.findByRole('textbox', { name: searchName });
  expect(screen.getByRole('list', { name: 'Vulnerability status summary' })).toBeInTheDocument();

  // A 1-character search is never sent to the API, so it is not an applied filter (the
  // Filters heading shows no count). LwDataView still keeps the search box mounted for any
  // non-empty value so the input can't vanish mid-typing.
  isDatasetEmpty = true;
  await user.type(search, 'a');
  expect(await screen.findByRole('textbox', { name: searchName })).toHaveValue('a');
  expect(screen.getByRole('heading', { name: 'Filters' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
});

it('keeps the search box mounted while a search refetches in filtered-to-zero', async () => {
  const searchName = 'Filter vulnerabilities by ID, key, package, or title';
  (useBeaconData as jest.Mock).mockImplementation(() => ({
    isLoading: false,
    isPlaceholderData: true,
    isError: false,
    error: null,
    data: emptyBeaconData,
  }));

  renderBeacon();
  const user = await selectCustomer('CID-01');
  const search = await screen.findByRole('textbox', { name: searchName });

  await user.type(search, 'ab');

  // Same node, still focused: the toolbar never unmounted during the placeholder refetch.
  expect(screen.getByRole('textbox', { name: searchName })).toBe(search);
  expect(search).toHaveFocus();
  expect(search).toHaveValue('ab');
  expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
});

// The search is debounced, so for one commit after Reset/clear the UI state is already empty while
// the displayed rows are still the filtered result. That must stay "filtered to zero" (toolbar and
// Reset mounted), never flash "No submissions yet" or drop focus.
describe('clearing a search-only filter that returned zero rows', () => {
  const searchName = 'Filter vulnerabilities by ID, key, package, or title';

  const setUpFilteredToZero = async () => {
    mockDebounce.isReal = true;
    (useBeaconData as jest.Mock).mockImplementation(
      (_customerId: string, filters?: { search?: string }) => ({
        isLoading: false,
        isPlaceholderData: false,
        isError: false,
        error: null,
        data: filters?.search ? emptyBeaconData : mockBeaconData,
      }),
    );

    renderBeacon();
    const user = await selectCustomer('CID-01');
    await user.type(await screen.findByRole('textbox', { name: searchName }), 'zz');
    expect(await screen.findByText('No results match the current filters')).toBeInTheDocument();

    // Switch to fake timers only now so the next debounce tick is under test control. Use
    // `fireEvent` below, not userEvent: its async wrapper advances fake timers by 0 after every
    // action, which would run the debounce tick before the assertion.
    jest.useFakeTimers();
  };

  const expectStillFilteredToZero = () => {
    expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
    expect(screen.getByText('No results match the current filters')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: searchName })).toBeInTheDocument();
  };

  afterEach(() => {
    jest.useRealTimers();
    mockDebounce.isReal = false;
  });

  it('keeps the filtered view when Reset filters is clicked', async () => {
    await setUpFilteredToZero();

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expectStillFilteredToZero();

    act(() => {
      jest.advanceTimersByTime(0);
    });
    expect(await screen.findByText(mockVulnerabilities[0].vulnerabilityId)).toBeInTheDocument();
    expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
  });

  it('keeps the filtered view when the search is cleared', async () => {
    await setUpFilteredToZero();

    fireEvent.change(screen.getByRole('textbox', { name: searchName }), { target: { value: '' } });
    expectStillFilteredToZero();

    act(() => {
      jest.advanceTimersByTime(0);
    });
    expect(await screen.findByText(mockVulnerabilities[0].vulnerabilityId)).toBeInTheDocument();
    expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
  });
});

it('requests one page of package summaries and returns to vulnerabilities', async () => {
  const first = mockVulnerabilities[0];
  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: false,
    isError: false,
    data: {
      ...mockBeaconData,
      vulnerabilities: [
        first,
        { ...first, uuid: 'second', vulnerabilityId: 'CVE-SECOND', severity: 'Critical' },
        { ...first, uuid: 'other-version', componentVersion: 'another-version' },
      ],
    },
  });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));

  const table = screen.getByRole('grid', { name: 'Package tracking table' });
  expect(within(table).getAllByRole('row')).toHaveLength(3);
  expect(within(table).getByRole('cell', { name: '2' })).toBeInTheDocument();
  expect(within(table).getByText('another-version')).toBeInTheDocument();
  expect(
    within(table).queryByRole('columnheader', { name: 'Vulnerability IDs' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Packages' })).toHaveAttribute('aria-pressed', 'true');
  expect(useBeaconPackagesQuery).toHaveBeenLastCalledWith(
    'CID-01',
    undefined,
    expect.objectContaining({ offset: 0 }),
    false,
  );
  expect(useBeaconData).toHaveBeenLastCalledWith(
    undefined,
    undefined,
    expect.objectContaining({ offset: 0 }),
    undefined,
  );

  await user.click(screen.getByRole('button', { name: 'Vulnerabilities', pressed: false }));
  expect(screen.getByRole('grid', { name: 'Vulnerability tracking table' })).toBeInTheDocument();
  expect(useBeaconData).toHaveBeenLastCalledWith(
    'CID-01',
    undefined,
    expect.objectContaining({ offset: 0 }),
    undefined,
  );
});

it('keeps ecosystems distinct and counts unique vulnerability IDs per package version', () => {
  const first = mockVulnerabilities[0];
  const rows = buildPackageRows([
    { ...first, severity: 'Low' },
    { ...first, uuid: 'duplicate', severity: 'Critical' },
    { ...first, uuid: 'second-id', vulnerabilityId: 'CVE-SECOND', publishedVersions: ['fixed'] },
    { ...first, uuid: 'other-ecosystem', ecosystem: 'different-ecosystem' },
  ]);
  expect(rows).toHaveLength(2);
  expect(rows[0].summary).toMatchObject({ vulnerabilities: 2, severity: 'Critical' });
});

it('summarises a package with its highest published version', () => {
  const first = mockVulnerabilities[0];
  const group = [
    { ...first, publishedVersions: ['1.9.0', '1.11.0'] },
    { ...first, uuid: 'second', vulnerabilityId: 'CVE-SECOND', publishedVersions: ['1.10.0'] },
  ];
  const [summaryRow] = buildPackageRows(group);

  render(summaryRow.summary.publishedVersions);
  expect(screen.getByText('1.11.0')).toBeInTheDocument();
  expect(screen.queryByText('1.10.0')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /more published versions/i }),
  ).not.toBeInTheDocument();
});

it('manages package columns independently and preserves the selection across views', async () => {
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  await user.click(screen.getByRole('button', { name: 'Manage columns' }));
  const dialog = screen.getByRole('dialog', { name: /manage columns/i });
  expect(
    within(dialog).queryByRole('checkbox', { name: 'Vulnerability IDs' }),
  ).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('checkbox', { name: 'CVEs by severity' }));
  await user.click(within(dialog).getByRole('button', { name: /save/i }));
  expect(screen.queryByRole('columnheader', { name: 'CVEs by severity' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Vulnerabilities', pressed: false }));
  expect(screen.getByRole('columnheader', { name: /Last Updated/ })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  expect(screen.queryByRole('columnheader', { name: 'CVEs by severity' })).not.toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: /Statuses/ })).toBeInTheDocument();
});

it('counts each CVE once at its highest severity and includes zero counts', () => {
  const first = mockVulnerabilities[0];
  const rows = buildPackageRows([
    { ...first, severity: 'Low' },
    { ...first, uuid: 'duplicate', severity: 'Critical' },
    { ...first, uuid: 'second', vulnerabilityId: 'CVE-SECOND', severity: 'Moderate' },
    { ...first, uuid: 'third', vulnerabilityId: 'CVE-THIRD', severity: 'Low' },
  ]);
  render(rows[0].summary.severityCounts);
  for (const label of ['Critical: 1', 'Important: 0', 'Moderate: 1', 'Low: 1']) {
    const severityCount = screen.getByLabelText(label);
    expect(severityCount).toHaveTextContent(label.split(': ')[1]);
    expect(severityCount.querySelector('svg')).toBeInTheDocument();
  }
});

/**
 * One package carrying a vulnerability in every status, plus a second package
 * so assertions can prove the expansion is scoped to the row it belongs to.
 */
const renderPackageView = async (extraSubmitted = 0, includeDuplicate = false) => {
  const first = mockVulnerabilities[0];
  const statuses = [
    'Published',
    'Validation',
    'On Hold',
    'Submitted',
    'Unremediated',
    'Classified',
    'Lightwell Network',
    'Fix in Progress',
    'Upstreaming',
  ] as const;
  const data = {
    ...mockBeaconData,
    vulnerabilities: [
      ...statuses.map((status, index) => ({
        ...first,
        uuid: `detail-${index}`,
        vulnerabilityId: `CVE-DETAIL-${index}`,
        status,
        title: `Vulnerability ${index}`,
        description: `Description ${index}`,
        duplicate: includeDuplicate && status === 'Submitted',
        duplicateOf: includeDuplicate && status === 'Submitted' ? 'LTWL-5717' : undefined,
        duplicateOfStatus: includeDuplicate && status === 'Submitted' ? 'Validation' : undefined,
        onHoldReasons: status === 'On Hold' ? ['Waiting for customer input'] : undefined,
        resolutionReason: status === 'Unremediated' ? 'No supported fix available' : undefined,
      })),
      ...Array.from({ length: extraSubmitted }, (_, index) => ({
        ...first,
        status: 'Submitted',
        uuid: `extra-${index}`,
        vulnerabilityId: `CVE-EXTRA-${index}`,
      })),
      {
        ...first,
        uuid: 'other-package',
        componentName: 'other-package',
        vulnerabilityId: 'CVE-OTHER',
      },
    ],
  };
  (useBeaconData as jest.Mock).mockReturnValue({ isLoading: false, isError: false, data });
  mockPackageDetailSource.mockReturnValue({ data });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  const table = screen.getByRole('grid', { name: 'Package tracking table' });

  return {
    user,
    toggles: within(table).getAllByRole('button', { name: / package details$/ }),
  };
};

const findPackageDrawer = async (name = mockVulnerabilities[0].componentName) => {
  const heading = await screen.findByRole('heading', { name });
  return heading.closest<HTMLElement>('#beacon-package-drawer')!;
};

/** Status down the drawer's Status column. The cell is an icon — a tooltip span,
 * or a popover trigger where there's a reason — so the label is read off the
 * accessible name rather than the text. */
const drawerStatuses = (panel: HTMLElement) =>
  [...panel.querySelectorAll('[data-label="Status"]')].map((cell) =>
    cell.querySelector('[aria-label]')?.getAttribute('aria-label'),
  );

it('disables export in package view and restores it in vulnerability view', async () => {
  const { user } = await renderPackageView();
  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Vulnerabilities' }));
  expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled();
});

it('opens a package drawer listing the package CVEs in pipeline order', async () => {
  const { user, toggles } = await renderPackageView();
  expect(toggles).toHaveLength(2);
  expect(toggles[0]).toHaveTextContent(mockVulnerabilities[0].componentName);
  expect(screen.queryByRole('columnheader', { name: 'Details' })).not.toBeInTheDocument();
  expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');

  await user.click(toggles[0]);
  const panel = await findPackageDrawer();
  const drawer = within(panel);

  expect(toggles[0]).toHaveAttribute('aria-expanded', 'true');
  expect(toggles[1]).toHaveAttribute('aria-expanded', 'false');
  expect(
    drawer.getByRole('heading', { name: mockVulnerabilities[0].componentName }),
  ).toBeInTheDocument();
  expect(panel.closest('.pf-v6-c-backdrop')?.parentElement).toBe(document.body);
  expect(drawer.getByLabelText(/^Highest severity:/)).toBeInTheDocument();
  expect(drawer.getByText('Statuses')).toBeInTheDocument();
  // One list, sorted into pipeline order — not a table per status.
  expect(drawer.getByRole('heading', { name: 'Vulnerabilities (9)' })).toBeInTheDocument();
  expect(drawerStatuses(panel)).toEqual([
    'Submitted',
    'Classified',
    'Fix in progress',
    'Validating',
    'Available in Lightwell Network',
    'Upstreaming',
    'Published',
    'On Hold',
    'No remediation',
  ]);
  // Severity is icon-only too — no visible text, label on the accessible name.
  const severityCells = [...panel.querySelectorAll('[data-label="Severity"]')];
  expect(severityCells).toHaveLength(9);
  for (const cell of severityCells) {
    expect(cell).toHaveTextContent('');
    expect(cell.querySelector('span[aria-label]')).toHaveAttribute('aria-label', 'Critical');
  }

  await user.click(drawer.getByRole('button', { name: 'Close package details' }));

  expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');
  expect(drawer.queryByRole('columnheader', { name: 'Vulnerability ID' })).not.toBeInTheDocument();
});

it('lists the selected package CVEs and excludes other packages', async () => {
  const { user, toggles } = await renderPackageView();
  await user.click(toggles[0]);
  const drawer = within(await findPackageDrawer());

  expect(drawer.getByText('CVE-DETAIL-3')).toBeInTheDocument();
  expect(drawer.getByText('Vulnerability 3')).toBeInTheDocument();
  expect(drawer.queryByText('Description 3')).not.toBeInTheDocument();
  expect(drawer.queryByText('CVE-OTHER')).not.toBeInTheDocument();
});

it('forgets the open package once a filter excludes it, so undoing that filter leaves it closed', async () => {
  const { user, toggles } = await renderPackageView();
  const packageHeading = { name: mockVulnerabilities[0].componentName };
  await user.click(toggles[0]);
  await findPackageDrawer();

  // Nothing is addressed, so All addressed excludes every package and the open
  // one stops resolving.
  mockPackageDetailSource.mockReturnValue({ data: { vulnerabilities: [] } });
  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));
  expect(screen.queryByRole('heading', packageHeading)).not.toBeInTheDocument();

  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));

  expect(screen.getByRole('grid', { name: 'Package tracking table' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', packageHeading)).not.toBeInTheDocument();
});

it('reports the whole package in the drawer even while filters narrow the table', async () => {
  const first = mockVulnerabilities[0];
  const inTable = { ...first, uuid: 'shown', vulnerabilityId: 'CVE-SHOWN', status: 'Submitted' };
  const filteredOut = {
    ...first,
    uuid: 'hidden',
    vulnerabilityId: 'CVE-HIDDEN',
    status: 'Published',
  };
  // The table query is filtered down to one CVE; the complete collection isn't.
  (useBeaconData as jest.Mock).mockReturnValue({
    isLoading: false,
    isError: false,
    data: { ...mockBeaconData, vulnerabilities: [inTable] },
  });
  mockPackageDetailSource.mockReturnValue({
    data: { ...mockBeaconData, vulnerabilities: [inTable, filteredOut] },
  });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));

  const table = screen.getByRole('grid', { name: 'Package tracking table' });
  expect(table.querySelector('[data-label="Vulnerabilities"]')).toHaveTextContent('1');

  await user.click(within(table).getByRole('button', { name: / package details$/ }));
  const panel = await findPackageDrawer();
  const drawer = within(panel);

  expect(drawer.getByText('CVE-SHOWN')).toBeInTheDocument();
  expect(drawer.getByText('CVE-HIDDEN')).toBeInTheDocument();
  expect(drawerStatuses(panel)).toEqual(['Submitted', 'Published']);
  // The header counts the whole package too, not the one CVE left in the table.
  expect(panel.querySelector('.beacon-package-drawer-header')).toHaveTextContent(
    '2 vulnerabilities',
  );
});

it('shows the published version summary term and column only when the package has one', async () => {
  const first = mockVulnerabilities[0];
  const data = {
    ...mockBeaconData,
    vulnerabilities: [
      { ...first, publishedVersions: ['2.17.2'] },
      { ...first, uuid: 'unfixed', componentName: 'unfixed-package', publishedVersions: [] },
    ],
  };
  (useBeaconData as jest.Mock).mockReturnValue({ isLoading: false, isError: false, data });
  mockPackageDetailSource.mockReturnValue({ data });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  const table = screen.getByRole('grid', { name: 'Package tracking table' });
  const [fixed, unfixed] = within(table).getAllByRole('button', { name: / package details$/ });

  // Scoped to the summary list: the version also appears in the table below it.
  const drawerSummary = (panel: HTMLElement) =>
    within(panel.querySelector<HTMLElement>('.beacon-package-drawer-summary')!);

  await user.click(fixed);
  const withPanel = await findPackageDrawer();
  const withVersion = drawerSummary(withPanel);
  expect(withVersion.getByText('Published version')).toBeInTheDocument();
  expect(withVersion.getByText('2.17.2')).toBeInTheDocument();
  expect(
    within(withPanel).getByRole('columnheader', { name: 'Published versions' }),
  ).toBeInTheDocument();

  await user.click(unfixed);
  const withoutPanel = await findPackageDrawer('unfixed-package');
  const withoutVersion = drawerSummary(withoutPanel);
  expect(withoutVersion.getByText('Statuses')).toBeInTheDocument();
  expect(withoutVersion.queryByText('Published version')).not.toBeInTheDocument();
  expect(
    within(withoutPanel).queryByRole('columnheader', { name: 'Published versions' }),
  ).not.toBeInTheDocument();
});

it('paginates the package vulnerability list as a whole', async () => {
  const { user, toggles } = await renderPackageView(10);
  await user.click(toggles[0]);
  const drawer = within(await findPackageDrawer());

  expect(drawer.getByText('CVE-DETAIL-3')).toBeInTheDocument();
  expect(drawer.queryByText('CVE-EXTRA-9')).not.toBeInTheDocument();

  await user.click(drawer.getByRole('button', { name: 'Go to next page' }));

  expect(drawer.getByText('CVE-EXTRA-9')).toBeInTheDocument();
  expect(drawer.queryByText('CVE-DETAIL-3')).not.toBeInTheDocument();
});

it('opens the resolution reason in a popover, only for statuses that carry one', async () => {
  const { user, toggles } = await renderPackageView();
  await user.click(toggles[0]);
  const panel = await findPackageDrawer();
  const drawer = within(panel);

  // One column set for the whole list — the reason no longer earns one of its own.
  expect(drawer.queryByRole('columnheader', { name: 'Reason' })).not.toBeInTheDocument();

  // Two of the nine statuses have a reason, so only those two are triggers.
  const triggers = drawer.getAllByRole('button', { name: /^(On Hold|No remediation)$/ });
  expect(triggers.map((trigger) => trigger.getAttribute('aria-label'))).toEqual([
    'On Hold',
    'No remediation',
  ]);

  for (const [status, reason] of [
    ['On Hold', 'Waiting for customer input'],
    ['No remediation', 'No supported fix available'],
  ] as const) {
    // The reason is behind the popover, not sitting in the cell.
    expect(screen.queryByText(reason)).not.toBeInTheDocument();

    await user.click(drawer.getByRole('button', { name: status }));
    const popover = await screen.findByRole('dialog', { name: status });

    expect(within(popover).getByText(reason)).toBeInTheDocument();
    await user.click(within(popover).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText(reason)).not.toBeInTheDocument());
  }
});

it('shows the canonical tracker in a package duplicate status popover', async () => {
  const { user, toggles } = await renderPackageView(0, true);
  await user.click(toggles[0]);
  const drawer = within(await findPackageDrawer());

  await user.click(drawer.getByRole('button', { name: 'Duplicate' }));

  const popover = await screen.findByRole('dialog', { name: 'Duplicate' });
  expect(within(popover).getByText('Tracking under LTWL-5717 [Validating]')).toBeInTheDocument();
});

it('shows distinct CVE counts with status icons in workflow order', () => {
  const first = mockVulnerabilities[0];
  const rows = buildPackageRows([
    { ...first, status: 'Unremediated' },
    { ...first, uuid: 'submitted', status: 'Submitted', vulnerabilityId: 'CVE-SUBMITTED' },
    { ...first, uuid: 'duplicate', status: 'Submitted', vulnerabilityId: 'CVE-SUBMITTED' },
    { ...first, uuid: 'validating', status: 'Validation', vulnerabilityId: 'CVE-VALIDATING' },
    { ...first, uuid: 'on-hold', status: 'On Hold', vulnerabilityId: 'CVE-ON-HOLD' },
  ]);
  const { container } = render(rows[0].summary.statuses);
  const labels = ['Submitted: 1', 'Validating: 1', 'On Hold: 1', 'No remediation: 1'];
  expect(
    [...container.querySelectorAll('[aria-label]')].map((item) => item.getAttribute('aria-label')),
  ).toEqual(labels);
  for (const label of labels) {
    const count = screen.getByLabelText(label);
    expect(count).toHaveTextContent('1');
    expect(count.querySelector('svg')).toBeInTheDocument();
  }
  expect(screen.queryByLabelText('Classified: 0')).not.toBeInTheDocument();
});

it('filters only package rows using complete statuses and leaves the vulnerability view unchanged', async () => {
  const first = mockVulnerabilities[0];
  const addressed = { ...first, componentName: 'addressed', status: 'Lightwell Network' };
  const mixed = { ...addressed, componentName: 'mixed' };
  const displayed = [addressed, mixed];
  (useBeaconData as jest.Mock).mockReturnValue({
    data: { ...mockBeaconData, vulnerabilities: displayed },
  });
  mockPackageDetailSource.mockReturnValue({
    data: { vulnerabilities: [...displayed, { ...mixed, uuid: 'hidden', status: 'On Hold' }] },
  });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  expect(screen.queryByRole('checkbox', { name: 'All addressed' })).not.toBeInTheDocument();
  expect(useBeaconPackagesQuery).toHaveBeenLastCalledWith(
    undefined,
    undefined,
    expect.objectContaining({ offset: 0 }),
    false,
  );
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));
  const table = screen.getByRole('grid', { name: 'Package tracking table' });
  expect(within(table).getByText('addressed')).toBeInTheDocument();
  expect(within(table).queryByText('mixed')).not.toBeInTheDocument();
  expect(useBeaconPackagesQuery).toHaveBeenLastCalledWith(
    'CID-01',
    undefined,
    expect.objectContaining({ offset: 0 }),
    true,
  );
  expect(screen.getByRole('heading', { name: 'Filters (1)' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('checkbox', { name: 'All addressed' })).not.toBeChecked();
  expect(within(table).getByText('mixed')).toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));
  await user.click(screen.getByRole('button', { name: 'Vulnerabilities', pressed: false }));
  expect(screen.queryByRole('checkbox', { name: 'All addressed' })).not.toBeInTheDocument();
  const vulnerabilities = screen.getByRole('grid', { name: 'Vulnerability tracking table' });
  expect(within(vulnerabilities).getByText(/mixed/)).toBeInTheDocument();
  expect(useBeaconData).toHaveBeenLastCalledWith(
    'CID-01',
    undefined,
    expect.objectContaining({ offset: 0 }),
    undefined,
  );
  expect(useBeaconPackagesQuery).toHaveBeenLastCalledWith(
    undefined,
    undefined,
    expect.objectContaining({ offset: 0 }),
    false,
  );
});

it('shows a filtered empty state when All addressed excludes every package', async () => {
  mockPackageDetailSource.mockReturnValue({ data: { vulnerabilities: [] } });
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));
  expect(screen.getByText('No results match the current filters')).toBeInTheDocument();
  expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(screen.getByRole('checkbox', { name: 'All addressed' })).not.toBeChecked();
});

it('resets All addressed when the customer changes', async () => {
  renderBeacon();
  const user = await selectCustomer('CID-01');
  await user.click(screen.getByRole('button', { name: 'Packages' }));
  await user.click(screen.getByRole('checkbox', { name: 'All addressed' }));
  await user.click(screen.getByRole('button', { name: 'CID-01' }));
  await user.click(await screen.findByRole('menuitem', { name: 'CID-214' }));
  expect(screen.getByRole('checkbox', { name: 'All addressed' })).not.toBeChecked();
  expect(useBeaconPackagesQuery).toHaveBeenLastCalledWith(
    'CID-214',
    undefined,
    expect.objectContaining({ offset: 0 }),
    false,
  );
});

describe('submission trends drawer', () => {
  const getCta = () => screen.getByRole('button', { name: 'View Beacon submission trends' });
  const noHistory = () => {
    const stats = getMockBeaconGlobalStatistics();
    return {
      total_vulnerabilities: stats.total_vulnerabilities.map((row) => ({
        ...row,
        global_count: 0,
        cid_count: 0,
      })),
      shared_vulnerabilities: stats.shared_vulnerabilities.map((row) => ({ ...row, cid_count: 0 })),
      shared_packages: stats.shared_packages.map((row) => ({ ...row, cid_count: 0 })),
    };
  };

  it("asks for the selected customer's statistics, and only once one is selected", async () => {
    renderBeacon();
    expect(useBeaconGlobalStatisticsQuery).toHaveBeenLastCalledWith(undefined);

    await selectCustomer('CID-01');

    expect(useBeaconGlobalStatisticsQuery).toHaveBeenLastCalledWith('CID-01');
  });

  it('hides the trends link when every month is zero', async () => {
    (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({ data: noHistory() });
    renderBeacon();

    await selectCustomer('CID-01');

    expect(
      screen.queryByRole('button', { name: 'View Beacon submission trends' }),
    ).not.toBeInTheDocument();
  });

  it('hides the trends link for the empty response sent for a customer the user cannot see', async () => {
    (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({
      data: { total_vulnerabilities: [], shared_vulnerabilities: [], shared_packages: [] },
    });
    renderBeacon();

    await selectCustomer('CID-01');

    expect(
      screen.queryByRole('button', { name: 'View Beacon submission trends' }),
    ).not.toBeInTheDocument();
  });

  it('hides the trends link while loading and when the request fails', async () => {
    (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({ data: undefined });
    renderBeacon();

    await selectCustomer('CID-01');

    expect(
      screen.queryByRole('button', { name: 'View Beacon submission trends' }),
    ).not.toBeInTheDocument();
  });

  it('names the first month with data in the intro instead of a fixed month', async () => {
    // A fixed "now" (months Jan-Dec); the mock's first three months are zero, so the story
    // starts at the fourth: April.
    (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({
      data: getMockBeaconGlobalStatistics(new Date(Date.UTC(2026, 11, 15))),
    });
    renderBeacon();
    const user = await selectCustomer('CID-01');

    await user.click(getCta());

    const drawer = within(await screen.findByRole('dialog', { name: 'Beacon Submission Trends' }));
    expect(drawer.getByText('Cumulative trends since April')).toBeInTheDocument();
  });

  it('offers the trends link only once a customer is selected', async () => {
    renderBeacon();
    expect(
      screen.queryByRole('button', { name: 'View Beacon submission trends' }),
    ).not.toBeInTheDocument();

    await selectCustomer('CID-01');

    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
  });

  it('puts the link in the title row of the header, above the pipeline', async () => {
    renderBeacon();
    await selectCustomer('CID-01');

    const titleRow = getCta().closest('.lw-c-page-header-chrome-slots') as HTMLElement;
    expect(within(titleRow).getByRole('heading', { name: 'Beacon' })).toBeInTheDocument();
    expect(
      within(titleRow).queryByLabelText('Submission pipeline metrics'),
    ).not.toBeInTheDocument();
  });

  it('opens a drawer with one chart section per metric and closes from its close button', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');

    await user.click(getCta());

    expect(getCta()).toHaveAttribute('aria-expanded', 'true');
    const drawer = within(await screen.findByRole('dialog', { name: 'Beacon Submission Trends' }));
    expect(
      drawer.getByRole('heading', { name: 'Fixes contributed to the Lightwell Network' }),
    ).toBeVisible();
    expect(drawer.getByRole('heading', { name: 'Shared Vulnerabilities' })).toBeVisible();
    expect(drawer.getByRole('heading', { name: 'Shared Packages' })).toBeVisible();
    expect(drawer.getAllByRole('table')).toHaveLength(3);
    expect(drawer.getByText(/only aggregate counts and overlap quantities/)).toBeInTheDocument();

    await user.click(drawer.getByRole('button', { name: 'Close submission trends' }));

    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows a message in place of a chart that has no counts', async () => {
    const stats = getMockBeaconGlobalStatistics();
    (useBeaconGlobalStatisticsQuery as jest.Mock).mockReturnValue({
      data: {
        ...stats,
        shared_vulnerabilities: stats.shared_vulnerabilities.map((row) => ({
          ...row,
          cid_count: 0,
        })),
      },
    });
    renderBeacon();
    const user = await selectCustomer('CID-01');

    await user.click(getCta());

    const drawer = within(await screen.findByRole('dialog', { name: 'Beacon Submission Trends' }));
    // The chart's heading and help stay; the empty plot is replaced by a sentence.
    expect(drawer.getByRole('heading', { name: 'Shared Vulnerabilities' })).toBeVisible();
    expect(
      drawer.getByText('No vulnerabilities shared with another member in this period.'),
    ).toBeVisible();
    // The other two charts are still drawn (one screen-reader table each).
    expect(drawer.getAllByRole('table')).toHaveLength(2);
  });

  it('is a modal dialog labelled by its title, with the page behind it dimmed', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('.pf-v6-c-backdrop')).not.toBeInTheDocument();

    await user.click(getCta());

    const panel = await screen.findByRole('dialog', { name: 'Beacon Submission Trends' });
    // From PF's focus trap, the same as the package drawer.
    expect(panel).toHaveAttribute('aria-modal', 'true');
    // Both the dimmed backdrop and the drawer sit directly in the body, above the page header.
    const backdrop = document.querySelector('.pf-v6-c-backdrop');
    expect(backdrop?.parentElement).toBe(document.body);
    expect(panel.closest('.pf-v6-c-drawer')?.parentElement).toBe(document.body);
  });

  it('closes when the dimmed page behind it is clicked', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');
    await user.click(getCta());
    await screen.findByRole('dialog', { name: 'Beacon Submission Trends' });

    await user.click(document.querySelector('.pf-v6-c-backdrop') as HTMLElement);

    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
    // The hook unmounts the overlay once its exit transition has finished (or after a fallback).
    await waitFor(() =>
      expect(document.querySelector('.pf-v6-c-backdrop')).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Escape pressed anywhere on the page, not only inside the drawer', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');
    await user.click(getCta());
    await screen.findByRole('dialog', { name: 'Beacon Submission Trends' });

    // Escape is bound to the document, so it closes the drawer wherever focus is.
    await user.keyboard('{Escape}');

    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes only a metric help popover on Escape, then the drawer on the next', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');
    await user.click(getCta());
    const drawer = within(await screen.findByRole('dialog', { name: 'Beacon Submission Trends' }));

    await user.click(
      drawer.getByRole('button', { name: 'About Fixes contributed to the Lightwell Network' }),
    );
    expect(
      await screen.findByRole('dialog', { name: /Fixes contributed to the Lightwell Network/ }),
    ).toBeVisible();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /Fixes contributed to the Lightwell Network/ }),
      ).toBeNull(),
    );
    expect(screen.getByRole('dialog', { name: 'Beacon Submission Trends' })).toBeInTheDocument();
    expect(getCta()).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');

    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
  });

  it('points the link at the drawer only while the drawer is mounted', async () => {
    renderBeacon();
    const user = await selectCustomer('CID-01');
    expect(getCta()).not.toHaveAttribute('aria-controls');

    await user.click(getCta());
    await screen.findByRole('dialog', { name: 'Beacon Submission Trends' });
    expect(getCta()).toHaveAttribute('aria-controls', 'beacon-trends-drawer');

    // The drawer stays mounted until its slide-out ends, so the link keeps pointing at it
    // until then.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(getCta()).not.toHaveAttribute('aria-controls'));
    expect(document.getElementById('beacon-trends-drawer')).toBeNull();
  });

  it('closes package details when trends opens, and trends when a package opens', async () => {
    const { user, toggles } = await renderPackageView();
    await user.click(toggles[0]);
    expect(toggles[0]).toHaveAttribute('aria-expanded', 'true');

    await user.click(getCta());

    expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');
    expect(getCta()).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggles[0]);

    expect(toggles[0]).toHaveAttribute('aria-expanded', 'true');
    expect(getCta()).toHaveAttribute('aria-expanded', 'false');
  });
});
