import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SubmissionPackagesTable, { toApiFilters } from './SubmissionPackagesTable';
import { useSubmissionPackagesQuery } from 'services/Lightwell/ClearinghouseQueries';

jest.mock('services/Lightwell/ClearinghouseQueries');
const mockedQuery = useSubmissionPackagesQuery as jest.Mock;

const packages = [
  {
    packageurl: 'pkg:maven/org.apache/commons-text@1.9',
    ecosystem: 'Java',
    name: 'org.apache:commons-text',
    version: '1.9',
    valid_purl: true,
  },
  {
    packageurl: 'pkg:npm/lodash',
    ecosystem: 'npm',
    name: 'lodash',
    version: '',
    valid_purl: false,
    invalid_reason: 'missing_version',
    invalid_detail: 'packageurl has no version',
  },
  {
    packageurl: 'foo-bar@1.2',
    ecosystem: 'Unknown',
    name: '',
    version: '',
    valid_purl: false,
    invalid_reason: 'not_a_purl',
    invalid_detail: 'purl scheme is not "pkg"',
  },
];

const mockQueryResult = (overrides = {}) =>
  mockedQuery.mockReturnValue({
    data: { data: packages, meta: { count: packages.length, limit: 10, offset: 0 } },
    isLoading: false,
    isFetching: false,
    isError: false,
    ...overrides,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockQueryResult();
});

describe('toApiFilters', () => {
  it('sends no filters when nothing is picked', () => {
    expect(toApiFilters({ ecosystem: [], validity: [] })).toEqual({});
  });

  it('maps a single validity choice to valid_purl', () => {
    expect(toApiFilters({ ecosystem: [], validity: ['valid'] })).toEqual({ valid_purl: true });
    expect(toApiFilters({ ecosystem: [], validity: ['invalid'] })).toEqual({ valid_purl: false });
  });

  it('ignores validity when both are picked and passes ecosystems through', () => {
    expect(toApiFilters({ ecosystem: ['Java'], validity: ['valid', 'invalid'] })).toEqual({
      ecosystem: ['Java'],
    });
  });
});

describe('SubmissionPackagesTable', () => {
  it('renders packages with their status', () => {
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Java', 'npm', 'Unknown']} />);

    expect(screen.getByText('org.apache:commons-text')).toBeInTheDocument();
    expect(screen.getByText('1.9')).toBeInTheDocument();
    expect(screen.getByText('Valid')).toBeInTheDocument();
    expect(screen.getByText('Missing version')).toBeInTheDocument();
    expect(screen.getByText('Not a purl')).toBeInTheDocument();
  });

  it('shows the raw packageurl as the name when it does not parse', () => {
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Unknown']} />);

    const row = screen.getByRole('row', { name: /foo-bar@1.2/ });
    expect(within(row).getAllByRole('cell')[0]).toHaveTextContent('foo-bar@1.2');
  });

  it('shows the invalid detail under the status label, and a dash for a missing version', () => {
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['npm']} />);

    const row = screen.getByRole('row', { name: /lodash/ });
    const [, version, , status] = within(row).getAllByRole('cell');
    expect(version).toHaveTextContent(/^—$/);
    expect(status).toHaveTextContent('Missing version');
    expect(status).toHaveTextContent('packageurl has no version');
  });

  const openFilterPanel = async (user: ReturnType<typeof userEvent.setup>) => {
    const toggle = screen.getByRole('button', { name: 'Toggle filters' });
    if (toggle.getAttribute('aria-expanded') !== 'true') await user.click(toggle);
  };

  it('starts on the initial validity filter, checked in the filter panel', async () => {
    const user = userEvent.setup();
    render(
      <SubmissionPackagesTable uuid='sub-1' ecosystems={['Java']} initialValidity={['invalid']} />,
    );

    expect(mockedQuery).toHaveBeenCalledWith('sub-1', 1, 10, { valid_purl: false });
    await openFilterPanel(user);
    expect(screen.getByRole('heading', { name: 'Filters (1)' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Status' })).getByRole('checkbox', {
        name: 'Invalid',
      }),
    ).toBeChecked();
  });

  it('resets filters from the filtered empty state', async () => {
    const user = userEvent.setup();
    mockQueryResult({ data: { data: [], meta: { count: 0 } } });
    render(
      <SubmissionPackagesTable uuid='sub-1' ecosystems={['Java']} initialValidity={['valid']} />,
    );

    expect(screen.getByText('No packages match the current filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));

    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, {});
    expect(screen.getByText('No packages found in this submission')).toBeInTheDocument();
  });

  it('pages on the server and returns to page 1 when a filter changes', async () => {
    const user = userEvent.setup();
    mockQueryResult({ data: { data: packages, meta: { count: 25 } } });
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Java', 'npm']} />);

    await user.click(screen.getAllByRole('button', { name: 'Go to next page' })[0]);
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 2, 10, {});

    await openFilterPanel(user);
    await user.click(screen.getByRole('checkbox', { name: 'npm' }));
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, { ecosystem: ['npm'] });
  });

  it('queries the first page with no filters', () => {
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Java']} />);

    expect(mockedQuery).toHaveBeenCalledWith('sub-1', 1, 10, {});
  });

  it('clears applied filters from the panel Reset', async () => {
    const user = userEvent.setup();
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Java', 'npm']} />);

    await openFilterPanel(user);
    await user.click(screen.getByRole('checkbox', { name: 'Java' }));
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, { ecosystem: ['Java'] });

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(mockedQuery).toHaveBeenLastCalledWith('sub-1', 1, 10, {});
  });

  it('shows an error state when loading fails', () => {
    mockQueryResult({ data: undefined, isError: true });
    render(<SubmissionPackagesTable uuid='sub-1' ecosystems={['Java']} />);

    expect(screen.getByText('Unable to load packages')).toBeInTheDocument();
  });
});
