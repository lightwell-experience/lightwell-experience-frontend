import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PackagesTable from './PackagesTable';
import { useLightwellRepositoryPackagesQuery } from 'services/Content/ContentQueries';
import {
  defaultLightwellContentItem,
  defaultLightwellRepositoryPackageItem,
  defaultLightwellRepositoryPackageResponse,
  defaultPythonPredisclosureContentItem,
  defaultPythonRemediatedContentItem,
  defaultPythonRemediatedRepositoryPackageItem,
  defaultPythonValidatedContentItem,
  defaultPythonValidatedPackageItem,
  pythonValidatedPipCommand,
  queryClient,
  ReactQueryTestWrapper,
} from 'testingHelpers';
import {
  getUserPreferences,
  LIGHTWELL_TECH_PREVIEW_ALERT_DISMISSED_LABEL,
  setUserPreference,
} from 'services/Lightwell/UserPreferencesApi';
import { ContentItem, RepositoryPackageItem } from 'services/Content/ContentApi';
import { getRepositoryPathSlug } from '../helpers';
import useLightwellRepository from '../../../Hooks/Lightwell/useLightwellRepository';
import { useLightwellNavigateTo } from '../../../Hooks/Lightwell/navigation/useLightwellNavigateTo';

jest.mock('services/Lightwell/UserPreferencesApi', () => ({
  ...jest.requireActual('services/Lightwell/UserPreferencesApi'),
  getUserPreferences: jest.fn(),
  setUserPreference: jest.fn(),
}));

jest.mock('services/Content/ContentQueries', () => ({
  useLightwellRepositoryPackagesQuery: jest.fn(),
}));

jest.mock('Hooks/Lightwell/useLightwellRepository');

jest.mock('Hooks/useDebounce', () => (value: unknown) => value);

const mockNavigateTo = jest.fn();

jest.mock('Hooks/Lightwell/navigation/useLightwellNavigateTo', () => ({
  useLightwellNavigateTo: jest.fn(),
}));

jest.mock('Hooks/Lightwell/navigation/useLightwellRootPath', () => ({
  useLightwellRootPath: jest.fn(() => '/lightwell'),
}));

const mockUseRemoteHook = jest.fn();
jest.mock('@scalprum/react-core', () => ({
  useRemoteHook: (...args: unknown[]) => mockUseRemoteHook(...args),
}));

jest.mock('@unleash/proxy-client-react', () => ({
  useFlag: jest.fn(() => true),
}));

const mockUseParams = jest.fn(() => ({
  repoName: getRepositoryPathSlug(
    defaultLightwellContentItem.content_type,
    defaultLightwellContentItem.security_level,
  ),
}));

let searchParams = new URLSearchParams();
const mockSetSearchParams = jest.fn((next: URLSearchParams) => {
  searchParams = next;
});

jest.mock('react-router-dom', () => ({
  useParams: () => mockUseParams(),
  useSearchParams: () => [searchParams, mockSetSearchParams],
  useNavigationType: () => 'REPLACE',
}));

jest.mock('../constants', () => ({
  ...jest.requireActual('../constants'),
  LIGHTWELL_USE_MOCK: false,
}));

const javaRemediatedContentItem: ContentItem = {
  ...defaultLightwellContentItem,
  name: 'lightwell/java/remediated',
  published_distribution_url: 'https://example.com/lightwell/java/remediated',
  uuid: '3875c35b-a67a-4ac2-a989-21139433c178',
  security_level: 'remediated',
};

const javaPredisclosureContentItem: ContentItem = {
  ...defaultLightwellContentItem,
  name: 'lightwell/java/predisclosure',
  published_distribution_url: 'https://example.com/lightwell/java/predisclosure',
  uuid: '3875c35b-a67a-4ac2-a989-21139433c179',
  security_level: 'predisclosure',
};

const predisclosurePackageItem: RepositoryPackageItem = {
  ...defaultLightwellRepositoryPackageItem,
  latest_releases: [
    { version: '3.14.0', release: 'rhlw-0005', created_at: '2026-07-01T00:00:00Z' },
  ],
};

const mockPackagesQuery = (
  overrides: Partial<ReturnType<typeof useLightwellRepositoryPackagesQuery>> = {},
) => ({
  isLoading: false,
  isFetching: false,
  isError: false,
  error: undefined,
  data: defaultLightwellRepositoryPackageResponse,
  ...overrides,
});

const mockRepository = (repository: ContentItem = defaultLightwellContentItem) => {
  (useLightwellRepository as jest.Mock).mockReturnValue({
    repository,
    repoUUID: repository.uuid,
    isLoading: false,
    isError: false,
    error: undefined,
  });
};

const renderPackagesTable = () =>
  render(
    <ReactQueryTestWrapper>
      <PackagesTable />
    </ReactQueryTestWrapper>,
  );

const mockClipboard = () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  return writeText;
};

const clickCopyButton = async (label: string) => {
  await userEvent.click(await screen.findByRole('button', { name: label }));
};

const javaValidatedTableCopyCommand = `${defaultLightwellRepositoryPackageItem.group}:${defaultLightwellRepositoryPackageItem.name}:3.14.0`;

afterEach(() => {
  // The test wrapper shares one QueryClient; drop cached preferences between tests.
  queryClient.clear();
});

beforeEach(() => {
  (getUserPreferences as jest.Mock).mockResolvedValue([]);
  (setUserPreference as jest.Mock).mockImplementation(async (label: string, value: string) => ({
    label,
    value,
  }));
  searchParams = new URLSearchParams();
  mockSetSearchParams.mockClear();
  mockNavigateTo.mockClear();
  (useLightwellNavigateTo as jest.Mock).mockReturnValue({
    navigateTo: mockNavigateTo,
  });
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug(
      defaultLightwellContentItem.content_type,
      defaultLightwellContentItem.security_level,
    ),
  });
  mockRepository();
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() => mockPackagesQuery());
});

it('shows empty state when there are no packages', async () => {
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: { ...defaultLightwellRepositoryPackageResponse, results: [], total: 0 },
    }),
  );

  renderPackagesTable();

  expect(
    await screen.findByText('No packages available yet in this repository.'),
  ).toBeInTheDocument();
});

it('renders with a single package', async () => {
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [defaultLightwellRepositoryPackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(screen.queryAllByText('Java Validated')).toHaveLength(1);
  expect(
    await screen.findByText('https://example.com/lightwell/java/validated'),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole('button', { name: 'org.json.test:json-test' }),
  ).toBeInTheDocument();
  expect(screen.queryByText('rhlw-3004-test')).not.toBeInTheDocument();
  expect(await screen.findByRole('button', { name: '3.14.0' })).toBeInTheDocument();
  expect(screen.getByText('3.14.0')).toBeInTheDocument();
  expect(document.querySelector('time[datetime="2026-07-01T00:00:00.000Z"]')).toBeInTheDocument();
});

it('shows a loading skeleton while packages are loading for the first time', () => {
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({ isLoading: true, data: undefined }),
  );

  renderPackagesTable();

  // First load: skeleton rows (one per page row); the kit holds back the toolbar.
  expect(screen.getByRole('grid', { name: 'Lightwell packages table' })).toBeInTheDocument();
  expect(document.querySelectorAll('tbody tr')).toHaveLength(20);
  expect(screen.queryByLabelText('Filter by name or group ID')).not.toBeInTheDocument();
});

it('keeps the packages table mounted while a refetch still has rows', async () => {
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({ isFetching: true, isPlaceholderData: true }),
  );

  renderPackagesTable();

  expect(screen.getByLabelText('Filter by name or group ID')).toBeInTheDocument();
  expect(await screen.findByRole('grid', { name: 'Lightwell packages table' })).toBeInTheDocument();
  expect(
    screen.getByText(defaultLightwellRepositoryPackageResponse.results[0].name, { exact: false }),
  ).toBeInTheDocument();
});

it('keeps the toolbar and the filtered view, not "No packages", while a refetch has no rows', () => {
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      isFetching: true,
      isPlaceholderData: true,
      data: { ...defaultLightwellRepositoryPackageResponse, results: [], total: 0 },
    }),
  );

  renderPackagesTable();

  // Placeholder rows are never the real data, so this is not "no packages yet".
  expect(screen.getByLabelText('Filter by name or group ID')).toBeInTheDocument();
  expect(
    screen.queryByText('No packages available yet in this repository.'),
  ).not.toBeInTheDocument();
});

it('shows an info Technology Preview alert on JavaScript repositories', async () => {
  mockRepository({
    ...defaultLightwellContentItem,
    name: 'lightwell/npm/remediated',
    content_type: 'npm',
    security_level: 'remediated',
  });

  renderPackagesTable();

  const title = await screen.findByText('This repository is in Technology Preview');
  const alert = title.closest('.pf-v6-c-alert');
  expect(alert).toHaveClass('lw-c-alert', 'pf-m-info', 'pf-m-inline');
  expect(screen.getByText(/Some packages may be removed or rebuilt/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Learn more/ })).toHaveAttribute(
    'href',
    'https://access.redhat.com/support/offerings/techpreview',
  );

  // Sits above the sensitive-data (yellow) alert.
  const sensitive = screen
    .getByText('This data is sensitive. Do not share or capture screenshots.')
    .closest('.pf-v6-c-alert') as HTMLElement;
  expect(alert?.compareDocumentPosition(sensitive)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it('dismisses the Technology Preview alert', async () => {
  mockRepository({
    ...defaultLightwellContentItem,
    name: 'lightwell/npm/validated',
    content_type: 'npm',
  });

  renderPackagesTable();

  const title = await screen.findByText('This repository is in Technology Preview');
  const alert = title.closest('.pf-v6-c-alert') as HTMLElement;
  fireEvent.click(within(alert).getByRole('button', { name: /close/i }));

  expect(screen.queryByText('This repository is in Technology Preview')).not.toBeInTheDocument();
  await waitFor(() =>
    expect(setUserPreference).toHaveBeenCalledWith(
      LIGHTWELL_TECH_PREVIEW_ALERT_DISMISSED_LABEL,
      'true',
    ),
  );
});

it('hides the Technology Preview alert when the user already dismissed it', async () => {
  (getUserPreferences as jest.Mock).mockResolvedValue([
    { label: LIGHTWELL_TECH_PREVIEW_ALERT_DISMISSED_LABEL, value: 'true' },
  ]);
  mockRepository({
    ...defaultLightwellContentItem,
    name: 'lightwell/npm/validated',
    content_type: 'npm',
  });

  renderPackagesTable();

  expect(await screen.findByRole('button', { name: 'Technology Preview' })).toBeInTheDocument();
  await waitFor(() => expect(getUserPreferences).toHaveBeenCalled());
  expect(screen.queryByText('This repository is in Technology Preview')).not.toBeInTheDocument();
});

it('shows a standard-size Technology Preview label after the title of a JavaScript repository', async () => {
  mockRepository({
    ...defaultLightwellContentItem,
    name: 'lightwell/npm/validated',
    content_type: 'npm',
  });

  renderPackagesTable();

  const trigger = await screen.findByRole('button', { name: 'Technology Preview' });
  const label = trigger.closest('.pf-v6-c-label');
  expect(label).toHaveClass('lw-c-label', 'pf-m-purple');
  expect(label).not.toHaveClass('pf-m-compact');
  expect(label?.closest('.lw-c-page-title-stack__labels')).toBeInTheDocument();

  fireEvent.click(trigger);
  expect(await screen.findByText('Technology Preview repository')).toBeInTheDocument();
});

it('shows no Technology Preview alert on non-JavaScript repositories', async () => {
  renderPackagesTable();

  expect(
    await screen.findByText('https://example.com/lightwell/java/validated'),
  ).toBeInTheDocument();
  expect(screen.queryByText('This repository is in Technology Preview')).not.toBeInTheDocument();
});

it('keeps the header and table shell mounted while the repository is resolving', () => {
  (useLightwellRepository as jest.Mock).mockReturnValue({
    repository: undefined,
    repoUUID: undefined,
    isLoading: true,
    isError: false,
    error: undefined,
  });

  renderPackagesTable();

  // Skeletons in the header's title and description, skeleton rows in the table;
  // no page-wide spinner, no search box until the first load settles.
  expect(screen.getByText('Loading page title')).toBeInTheDocument();
  expect(screen.getByText('Loading page description')).toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'Lightwell packages table' })).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Filter by name or group ID')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Connect' })).not.toBeInTheDocument();
});

const searchToNoPackages = async () => {
  renderPackagesTable();
  const searchBox = await screen.findByLabelText('Filter by name or group ID');
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: { ...defaultLightwellRepositoryPackageResponse, results: [], total: 0 },
    }),
  );
  await userEvent.type(searchBox, 'missing');
};

it('shows filtered empty state when search returns no packages', async () => {
  await searchToNoPackages();

  expect(await screen.findByText('No results found')).toBeInTheDocument();
  // The search stays, so the user can change it.
  expect(screen.getByLabelText('Filter by name or group ID')).toHaveValue('missing');
});

it('navigates to package details when a package name is clicked', async () => {
  renderPackagesTable();

  await userEvent.click(await screen.findByRole('button', { name: 'org.json.test:json-test' }));

  expect(mockNavigateTo).toHaveBeenCalledWith('packageDetails', {
    repoSlug: getRepositoryPathSlug(
      defaultLightwellContentItem.content_type,
      defaultLightwellContentItem.security_level,
    ),
    packageName: 'json-test',
    groupId: defaultLightwellRepositoryPackageItem.group,
    packagesParams: { search: '', page: 1, sortBy: 'last_updated', sortDirection: 'desc' },
  });
});

it('registers breadcrumbs with Chrome via useRemoteHook', async () => {
  renderPackagesTable();

  await screen.findByRole('heading', { name: 'Java Validated' });

  expect(mockUseRemoteHook).toHaveBeenCalledWith({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: [
      [
        { pathname: '/lightwell', title: 'Lightwell Repositories' },
        {
          pathname: `/lightwell/${getRepositoryPathSlug(defaultLightwellContentItem.content_type, defaultLightwellContentItem.security_level)}`,
          title: 'Java Validated',
        },
      ],
      { dropLastChromeSegment: true },
    ],
  });
});

it('copies the maven coordinate when a validated version label is clicked', async () => {
  const writeText = mockClipboard();
  renderPackagesTable();

  await clickCopyButton('3.14.0');

  expect(writeText).toHaveBeenCalledWith(javaValidatedTableCopyCommand);
});

it('expands additional versions when "N more" is clicked', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('python', 'validated'),
  });
  mockRepository(defaultPythonValidatedContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [defaultPythonValidatedPackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(screen.getByText('2.21.2')).toBeInTheDocument();
  expect(screen.queryByText('2.20.0')).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: '1 more' }));

  expect(screen.getByText('2.20.0')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'hide' })).toBeInTheDocument();
});

it('renders remediated java packages with a Latest release column', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('maven', 'remediated'),
  });
  mockRepository(javaRemediatedContentItem);

  renderPackagesTable();

  expect(await screen.findByRole('heading', { name: 'Java Remediated' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Latest release' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: '3.14.0.rhlw-0004' })).toBeInTheDocument();
});

it('shows one version row per upstream version with its latest release only', async () => {
  const multiReleasePackage: RepositoryPackageItem = {
    group: 'org.example',
    name: 'my-lib',
    versions: ['2.0.0', '1.0.0'],
    latest_releases: [
      { version: '2.0.0', release: 'rhlw-2', created_at: '2026-07-02T00:00:00Z' },
      { version: '2.0.0', release: 'rhlw-1', created_at: '2026-07-01T00:00:00Z' },
      { version: '1.0.0', release: 'rhlw-3', created_at: '2026-06-15T00:00:00Z' },
      { version: '1.0.0', release: 'rhlw-1', created_at: '2026-06-13T00:00:00Z' },
    ],
  };

  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('maven', 'remediated'),
  });
  mockRepository(javaRemediatedContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [multiReleasePackage],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  // Version column: 2.0.0 shown once (not duplicated for each release), 1.0.0 collapsed
  expect(await screen.findByText('2.0.0')).toBeInTheDocument();
  expect(screen.queryAllByText('2.0.0')).toHaveLength(1);
  expect(screen.queryByText('1.0.0')).not.toBeInTheDocument();

  // Latest release column: shows the latest release for 2.0.0, not the older one
  expect(screen.getByRole('button', { name: '2.0.0.rhlw-2' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '2.0.0.rhlw-1' })).not.toBeInTheDocument();

  // Expand to reveal 1.0.0 with its latest release (rhlw-3, not rhlw-1)
  await userEvent.click(screen.getByRole('button', { name: '1 more' }));
  expect(screen.getByText('1.0.0')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '1.0.0.rhlw-3' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '1.0.0.rhlw-1' })).not.toBeInTheDocument();
});

it('renders python validated packages with pip copy labels and no group ID column', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('python', 'validated'),
  });
  mockRepository(defaultPythonValidatedContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [defaultPythonValidatedPackageItem],
        total: 1,
      },
    }),
  );

  const writeText = mockClipboard();
  renderPackagesTable();

  expect(await screen.findByRole('heading', { name: 'Python Validated' })).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Group ID' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Latest release' })).not.toBeInTheDocument();

  await clickCopyButton('2.21.2');
  expect(writeText).toHaveBeenCalledWith(pythonValidatedPipCommand);
});

it('renders python remediated packages with a Latest release column', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('python', 'remediated'),
  });
  mockRepository(defaultPythonRemediatedContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [defaultPythonRemediatedRepositoryPackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(await screen.findByRole('heading', { name: 'Python Remediated' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Latest release' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: '2.32.0+rhlw.2' })).toBeInTheDocument();
});

it('renders python predisclosure packages with a Latest release column', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('python', 'predisclosure'),
  });
  mockRepository(defaultPythonPredisclosureContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [defaultPythonRemediatedRepositoryPackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(await screen.findByRole('heading', { name: 'Python Predisclosure' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Latest release' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: '2.32.0+rhlw.2' })).toBeInTheDocument();
});

it('groups published Python releases and copies the latest version', async () => {
  const writeText = mockClipboard();
  mockUseParams.mockReturnValue({ repoName: getRepositoryPathSlug('python', 'remediated') });
  mockRepository(defaultPythonRemediatedContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [
          {
            group: '',
            name: 'lightwell-fixture',
            versions: ['3.0.1'],
            latest_releases: [
              { version: '3.0.1', release: 'rhlw.1', created_at: '2026-07-01T00:00:00Z' },
              { version: '3.0.1', release: 'rhlw.2', created_at: '2026-07-02T00:00:00Z' },
            ],
          },
        ],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(await screen.findByText('3.0.1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '3.0.1+rhlw.1' })).not.toBeInTheDocument();
  await clickCopyButton('3.0.1+rhlw.2');
  expect(writeText).toHaveBeenCalledWith('pip install lightwell-fixture==3.0.1+rhlw.2');
});

it('clears the search filter from the filtered empty state', async () => {
  await searchToNoPackages();
  expect(await screen.findByText('No results found')).toBeInTheDocument();

  // Without the search, the repository's packages come back.
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() => mockPackagesQuery());
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));

  await waitFor(() => expect(screen.getByLabelText('Filter by name or group ID')).toHaveValue(''));
});

it('renders connect action and repository description', async () => {
  renderPackagesTable();

  expect(await screen.findByRole('button', { name: 'Connect' })).toBeInTheDocument();
  expect(
    screen.getByText(
      'Maven artifacts rebuilt from source by Red Hat. Verified end-to-end with no modifications.',
    ),
  ).toBeInTheDocument();
});

it('renders predisclosure packages with Latest release column', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('maven', 'predisclosure'),
  });
  mockRepository(javaPredisclosureContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [predisclosurePackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  expect(await screen.findByRole('heading', { name: 'Java Predisclosure' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Latest release' })).toBeInTheDocument();
});

it('displays sensitive data warning for predisclosure repositories', async () => {
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('maven', 'predisclosure'),
  });
  mockRepository(javaPredisclosureContentItem);
  (useLightwellRepositoryPackagesQuery as jest.Mock).mockImplementation(() =>
    mockPackagesQuery({
      data: {
        ...defaultLightwellRepositoryPackageResponse,
        results: [predisclosurePackageItem],
        total: 1,
      },
    }),
  );

  renderPackagesTable();

  await screen.findByRole('heading', { name: 'Java Predisclosure' });

  expect(screen.getByText(/sensitive/i)).toBeInTheDocument();
});

const expectPackagesQuerySort = (
  sortBy: string | undefined,
  page = 1,
  uuid = defaultLightwellContentItem.uuid,
) => {
  expect(useLightwellRepositoryPackagesQuery).toHaveBeenLastCalledWith(
    uuid,
    page,
    expect.any(Number),
    expect.any(String),
    sortBy,
    true,
  );
};

it('sorts package name and last updated from the column headers', async () => {
  renderPackagesTable();

  const updatedHeader = await screen.findByRole('columnheader', { name: 'Last updated' });
  expect(updatedHeader).toHaveAttribute('aria-sort', 'descending');
  expect(screen.getByRole('columnheader', { name: 'Package' })).not.toHaveAttribute('aria-sort');
  expect(
    within(screen.getByRole('columnheader', { name: 'Version' })).queryByRole('button'),
  ).not.toBeInTheDocument();
  expectPackagesQuerySort(undefined);

  await userEvent.click(screen.getByRole('button', { name: 'Package' }));

  await waitFor(() => expectPackagesQuerySort('name:asc'));
  expect(screen.getByRole('columnheader', { name: 'Package' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(mockSetSearchParams).toHaveBeenCalledWith(new URLSearchParams('sort_by=name:asc'), {
    replace: true,
  });

  await userEvent.click(within(updatedHeader).getByRole('button', { name: 'Last updated' }));

  await waitFor(() => expectPackagesQuerySort(undefined));
  expect(screen.getByRole('columnheader', { name: 'Last updated' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  expect(screen.getByRole('columnheader', { name: 'Package' })).not.toHaveAttribute('aria-sort');
  expect(mockSetSearchParams).toHaveBeenLastCalledWith(new URLSearchParams(), { replace: true });

  await userEvent.click(await screen.findByRole('button', { name: 'org.json.test:json-test' }));

  expect(mockNavigateTo).toHaveBeenCalledWith('packageDetails', {
    repoSlug: getRepositoryPathSlug(
      defaultLightwellContentItem.content_type,
      defaultLightwellContentItem.security_level,
    ),
    packageName: 'json-test',
    groupId: defaultLightwellRepositoryPackageItem.group,
    packagesParams: { search: '', page: 1, sortBy: 'last_updated', sortDirection: 'desc' },
  });
});

it('shows the sort from a deep link on its column header', async () => {
  searchParams = new URLSearchParams('sort_by=name:desc');

  renderPackagesTable();

  expect(await screen.findByRole('columnheader', { name: 'Package' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  expect(screen.getByRole('columnheader', { name: 'Last updated' })).not.toHaveAttribute(
    'aria-sort',
  );
  expectPackagesQuerySort('name:desc');
});

it('sorts last updated when the latest release column is present and resets the page', async () => {
  searchParams = new URLSearchParams('search=json&page=3');
  mockUseParams.mockReturnValue({
    repoName: getRepositoryPathSlug('maven', 'remediated'),
  });
  mockRepository(javaRemediatedContentItem);

  renderPackagesTable();

  const releaseHeader = await screen.findByRole('columnheader', { name: 'Latest release' });
  expect(within(releaseHeader).queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Last updated' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  expectPackagesQuerySort(undefined, 3, javaRemediatedContentItem.uuid);

  await userEvent.click(screen.getByRole('button', { name: 'Last updated' }));

  await waitFor(() =>
    expectPackagesQuerySort('last_updated:asc', 1, javaRemediatedContentItem.uuid),
  );
  expect(screen.getByRole('columnheader', { name: 'Last updated' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(mockSetSearchParams).toHaveBeenCalledWith(
    new URLSearchParams('search=json&sort_by=last_updated:asc'),
    { replace: true },
  );
});

it.each(['@types', '-'])(
  'displays npm package names and navigates with scope %s',
  async (scope) => {
    const user = userEvent.setup();
    const repo = {
      ...defaultLightwellContentItem,
      content_type: 'npm',
      security_level: 'validated',
      name: 'lightwell/javascript/validated',
    };
    mockRepository(repo);
    mockUseParams.mockReturnValue({ repoName: 'javascript-validated' });
    (useLightwellRepositoryPackagesQuery as jest.Mock).mockReturnValue(
      mockPackagesQuery({
        data: {
          results: [
            { group: scope, name: 'node', versions: ['1.0.0-beta', '1.0.0'], latest_releases: [] },
          ],
          total: 1,
          limit: 20,
          offset: 0,
        },
      }),
    );
    renderPackagesTable();
    const name = scope === '-' ? 'node' : '@types/node';
    await user.click(await screen.findByRole('button', { name }));
    expect(mockNavigateTo).toHaveBeenCalledWith(
      'packageDetails',
      expect.objectContaining({
        repoSlug: 'javascript-validated',
        packageName: 'node',
        groupId: scope === '-' ? undefined : scope,
      }),
    );
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: '1.0.0' }));
    expect(writeText).toHaveBeenCalledWith(`npm install ${name}@1.0.0`);
    expect(screen.getByPlaceholderText('Filter by name or scope')).toBeInTheDocument();
  },
);
