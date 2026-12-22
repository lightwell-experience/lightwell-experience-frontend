import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import TrackedFilesTable from './TrackedFilesTable';
import { useCoverageReportSessionsQuery } from 'services/Lightwell/CoverageReportsQueries';
import {
  defaultCoverageReportSessionsListResponse,
  emptyCoverageReportSessionsListResponse,
  ReactQueryTestWrapper,
} from 'testingHelpers';

jest.mock('services/Lightwell/CoverageReportsQueries', () => ({
  useCoverageReportSessionsQuery: jest.fn(),
}));

jest.mock('./RemoveTrackedFileAction', () => () => null);

const mockNavigateToLensReport = jest.fn();

jest.mock('Hooks/Lightwell/navigation/useLightwellNavigateTo', () => ({
  useLightwellNavigateTo: jest.fn(() => ({
    navigateToLens: jest.fn(),
    navigateToLensReport: mockNavigateToLensReport,
  })),
}));

const defaultQuery = {
  data: defaultCoverageReportSessionsListResponse,
  isLoading: false,
  isPlaceholderData: false,
  isError: false,
};

const renderTrackedFilesTable = () =>
  render(
    <ReactQueryTestWrapper>
      <TrackedFilesTable />
    </ReactQueryTestWrapper>,
  );

describe('TrackedFilesTable', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useCoverageReportSessionsQuery as jest.Mock).mockReturnValue(defaultQuery);
  });

  it('renders the heading inside the table card', () => {
    renderTrackedFilesTable();
    expect(screen.getByRole('heading', { name: 'Tracked files' })).toBeInTheDocument();
  });

  it('fetches the first page at the default page size', () => {
    renderTrackedFilesTable();
    expect(useCoverageReportSessionsQuery).toHaveBeenCalledWith(1, 10, 'active', '', true);
  });

  it('passes the search term alongside the active tracking filter and clears it', async () => {
    renderTrackedFilesTable();
    const input = screen.getByPlaceholderText('Filter by filename');
    await userEvent.type(input, 'manifest.csv');
    await waitFor(() =>
      expect(useCoverageReportSessionsQuery).toHaveBeenLastCalledWith(
        1,
        10,
        'active',
        'manifest.csv',
        true,
      ),
    );
    await userEvent.clear(input);
    await waitFor(() =>
      expect(useCoverageReportSessionsQuery).toHaveBeenLastCalledWith(1, 10, 'active', '', true),
    );
  });

  it('renders one row per session with latest report metrics and session timestamps', () => {
    renderTrackedFilesTable();
    expect(
      screen.getByRole('button', { name: 'Analysis for Vuln-Report_2026-08-18.csv' }),
    ).toBeInTheDocument();
    expect(document.querySelector('time[datetime="2026-08-18T00:00:00.000Z"]')).toHaveTextContent(
      /ago$/,
    );
    expect(document.querySelector('time[datetime="2026-08-22T00:00:00.000Z"]')).toHaveTextContent(
      /ago$/,
    );
    expect(screen.getByText('1,370 / 1,830')).toBeInTheDocument();
    expect(screen.getByText('1,100')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /75%.*Improved/ })).toBeInTheDocument();
    expect(screen.getAllByText('Improved')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Analysis for requirements.txt' }),
    ).toBeInTheDocument();
    expect(screen.getByText('10 / 10')).toBeInTheDocument();
  });

  it('opens the latest report using the session label', async () => {
    renderTrackedFilesTable();
    await userEvent.click(
      screen.getByRole('button', { name: 'Analysis for Vuln-Report_2026-08-18.csv' }),
    );
    expect(mockNavigateToLensReport).toHaveBeenCalledWith('report-1', {
      state: { filename: 'Vuln-Report_2026-08-18.csv' },
    });
  });

  it('uses the session display name when the report has no filename', async () => {
    renderTrackedFilesTable();
    await userEvent.click(screen.getByRole('button', { name: 'Analysis for no-filename' }));
    expect(mockNavigateToLensReport).toHaveBeenCalledWith('report-3', {
      state: { filename: 'no-filename' },
    });
  });

  it('shows the empty state when there are no tracked files', () => {
    (useCoverageReportSessionsQuery as jest.Mock).mockReturnValue({
      ...defaultQuery,
      data: emptyCoverageReportSessionsListResponse,
    });
    renderTrackedFilesTable();
    expect(screen.getByText('No tracked files yet')).toBeInTheDocument();
    expect(
      screen.getByText('Upload a file with tracking enabled to see its analysis here.'),
    ).toBeInTheDocument();
  });

  it('shows the error state when the list cannot be loaded', () => {
    (useCoverageReportSessionsQuery as jest.Mock).mockReturnValue({
      ...defaultQuery,
      data: undefined,
      isError: true,
    });
    renderTrackedFilesTable();
    expect(screen.getByText('Unable to load tracked files')).toBeInTheDocument();
  });
});
