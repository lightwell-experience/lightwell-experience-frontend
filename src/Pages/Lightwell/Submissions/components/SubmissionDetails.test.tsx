import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SubmissionDetails from './SubmissionDetails';
import { useSubmissionDetail } from '../hooks/useSubmissionDetail';

jest.mock('../hooks/useSubmissionDetail');
jest.mock('./SubmissionPackagesTable', () => ({
  __esModule: true,
  default: ({
    ecosystems,
    initialValidity,
  }: {
    ecosystems: string[];
    initialValidity?: string[];
  }) => (
    <div data-ouia-component-id='packages-table' data-validity={initialValidity?.join(',') ?? ''}>
      {ecosystems.join(',')}
    </div>
  ),
}));
jest.mock('./SubmissionEcosystemChart', () => ({
  __esModule: true,
  default: () => <div data-ouia-component-id='ecosystem-chart' />,
}));
const mockedHook = useSubmissionDetail as jest.Mock;

let mockCurrentUsername: string | undefined;
jest.mock('../hooks/useCurrentUsername', () => ({
  useCurrentUsername: () => mockCurrentUsername,
}));

type BuildHookOptions = Record<string, unknown> & {
  /** Per-file `can_delete` applied to every file. */
  fileCanDelete?: boolean;
  /** Per-file `can_download` applied to every file. */
  fileCanDownload?: boolean;
};

const buildHook = ({
  fileCanDelete = true,
  fileCanDownload = true,
  ...overrides
}: BuildHookOptions = {}) => ({
  submission: {
    uuid: 'sub-1',
    status: 'pending',
    created_at: '2026-10-20T10:00:00Z',
    username: 'author@example.com',
    name: 'RHOSE-4.9.json',
  },
  isLoading: false,
  isError: false,
  canAddReproducers: true,
  canDelete: true,
  canSubmit: true,
  canProcess: false,
  canDownload: true,
  mainFile: {
    uuid: 'f-0',
    filename: 'RHOSE-4.9.json',
    can_delete: fileCanDelete,
    can_download: fileCanDownload,
  },
  reproducerFiles: [
    {
      uuid: 'f-1',
      filename: 'repro.jpg',
      username: 'author@example.com',
      created_at: '2026-10-20T10:05:00Z',
      can_delete: fileCanDelete,
      can_download: fileCanDownload,
    },
    {
      uuid: 'f-2',
      filename: 'trace.log',
      username: 'helper@example.com',
      created_at: '2026-10-20T10:06:00Z',
      can_delete: fileCanDelete,
      can_download: fileCanDownload,
    },
  ],
  addFiles: jest.fn(),
  deleteFile: jest.fn(),
  deleteWholeSubmission: jest.fn(),
  submit: jest.fn(),
  process: jest.fn(),
  download: jest.fn(),
  downloadArchive: jest.fn(),
  isAddingFiles: false,
  addingCount: 0,
  isMutating: false,
  isSubmitting: false,
  isProcessing: false,
  isDownloadingArchive: false,
  ...overrides,
});

const confirmInDialog = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name }));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCurrentUsername = undefined;
  mockedHook.mockReturnValue(buildHook());
});

describe('SubmissionDetails', () => {
  it('lists reproducer files with a success note each', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('repro.jpg')).toBeInTheDocument();
    expect(screen.getByText('trace.log')).toBeInTheDocument();
    expect(screen.getAllByText(/successfully uploaded/i)).toHaveLength(2);
    expect(
      screen.getByText('Successfully uploaded by author@example.com at 20 Oct 2026'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Successfully uploaded by helper@example.com at 20 Oct 2026'),
    ).toBeInTheDocument();
  });

  it("shows each reproducer's scan result under its upload note", () => {
    const [repro, trace] = buildHook().reproducerFiles;
    mockedHook.mockReturnValue(
      buildHook({
        reproducerFiles: [
          { ...repro, scan_status: 'not_scanned', not_scanned_reason: 'binary' },
          {
            ...trace,
            scan_status: 'scanned',
            findings_summary: {
              total: 1,
              emails: 1,
              home_usernames: 0,
              credentials: 0,
              ip_addresses: 0,
            },
          },
        ],
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('Not scanned — not a text file')).toBeInTheDocument();
    expect(screen.getByText(/^1 possible sensitive item found/)).toBeInTheDocument();
  });

  it('shows no scan line for reproducers uploaded before scanning existed', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByText(/scanned|possible sensitive/i)).not.toBeInTheDocument();
  });

  it('omits "by <name>" for files the current user uploaded, keeping the date', () => {
    mockCurrentUsername = 'author@example.com';
    render(<SubmissionDetails uuid='sub-1' />);

    // The current user's own file: date only, no "by author@example.com".
    expect(screen.getByText('Successfully uploaded at 20 Oct 2026')).toBeInTheDocument();
    expect(
      screen.queryByText('Successfully uploaded by author@example.com at 20 Oct 2026'),
    ).not.toBeInTheDocument();
    // Someone else's file still shows the uploader.
    expect(
      screen.getByText('Successfully uploaded by helper@example.com at 20 Oct 2026'),
    ).toBeInTheDocument();
  });

  it('shows the filename, status, the per-file download, and the archive download', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('Filename')).toBeInTheDocument();
    expect(screen.getByText('RHOSE-4.9.json')).toBeInTheDocument();
    expect(screen.getByText('Status:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download RHOSE-4.9.json/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download all' })).toBeInTheDocument();
  });

  it('downloads the whole submission as an archive when "Download all" is clicked', async () => {
    const downloadArchive = jest.fn();
    mockedHook.mockReturnValue(buildHook({ downloadArchive }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: 'Download all' }));

    expect(downloadArchive).toHaveBeenCalledTimes(1);
  });

  it('disables "Download all" and shows a spinner while the archive downloads', () => {
    mockedHook.mockReturnValue(buildHook({ isDownloadingArchive: true }));
    render(<SubmissionDetails uuid='sub-1' />);

    const button = screen.getByRole('button', { name: /Download all/ });
    expect(button).toBeDisabled();
    expect(within(button).getByRole('progressbar')).toBeInTheDocument();
  });

  it('disables Submit without a spinner while another action (e.g. adding files) runs', () => {
    mockedHook.mockReturnValue(buildHook({ isMutating: true }));
    render(<SubmissionDetails uuid='sub-1' />);

    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toBeDisabled();
    expect(within(submit).queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows a spinner on Submit only while submitting', () => {
    mockedHook.mockReturnValue(buildHook({ isMutating: true, isSubmitting: true }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(
      within(screen.getByRole('button', { name: /Submit/ })).getByRole('progressbar'),
    ).toBeInTheDocument();
  });

  it('hides the header downloads when the user cannot download', () => {
    mockedHook.mockReturnValue(buildHook({ canDownload: false, fileCanDownload: false }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByRole('button', { name: 'Download all' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Download RHOSE-4.9.json/i }),
    ).not.toBeInTheDocument();
  });

  it('shows the submission name instead of the filename when the user cannot download', () => {
    mockedHook.mockReturnValue(
      buildHook({
        canDownload: false,
        submission: { ...buildHook().submission, name: 'My submission' },
        mainFile: {
          uuid: 'f-0',
          filename: 'secret-internal.json',
          can_delete: false,
          can_download: false,
        },
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('My submission')).toBeInTheDocument();
    expect(screen.queryByText('secret-internal.json')).not.toBeInTheDocument();
  });

  it('shows skeleton rows while reproducers are uploading', () => {
    mockedHook.mockReturnValue(buildHook({ isAddingFiles: true, addingCount: 2 }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getAllByText('Uploading reproducer file')).toHaveLength(2);
  });

  it('shows a reproducers title with the count', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('Reproducers (2)')).toBeInTheDocument();
  });

  it('shows an empty state when there are no reproducers', () => {
    mockedHook.mockReturnValue(buildHook({ reproducerFiles: [] }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText(/No reproducer files/i)).toBeInTheDocument();
  });

  it('shows the footer edit controls plus per-row download and delete when permitted', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByRole('button', { name: 'Add more reproducers' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download repro.jpg/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete repro.jpg/i })).toBeInTheDocument();
  });

  it('lets a non-author write user add reproducers but hides submit/delete controls', () => {
    // The backend allows adding reproducers but not deleting/submitting (not the author).
    mockedHook.mockReturnValue(
      buildHook({
        canAddReproducers: true,
        canDelete: false,
        canSubmit: false,
        fileCanDelete: false,
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    // Adding reproducers stays available to any write user while pending.
    expect(screen.getByRole('button', { name: 'Add more reproducers' })).toBeInTheDocument();
    // Author-only controls are hidden.
    expect(screen.queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete repro.jpg/i })).not.toBeInTheDocument();
  });

  it('shows only downloads for a read-only viewer who cannot edit or process', () => {
    mockedHook.mockReturnValue(
      buildHook({
        canAddReproducers: false,
        canDelete: false,
        canSubmit: false,
        canProcess: false,
        fileCanDelete: false,
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByRole('button', { name: 'Add more reproducers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as processed' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete repro.jpg/i })).not.toBeInTheDocument();
    // Downloads remain: the footer "Download all" and the per-row download.
    expect(screen.getByRole('button', { name: 'Download all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download repro.jpg/i })).toBeInTheDocument();
  });

  it('hides the footer entirely when no edit/process/download actions are available', () => {
    mockedHook.mockReturnValue(
      buildHook({
        canAddReproducers: false,
        canDelete: false,
        canSubmit: false,
        canProcess: false,
        canDownload: false,
        fileCanDelete: false,
        fileCanDownload: false,
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByRole('button', { name: 'Add more reproducers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as processed' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download all' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download repro.jpg/i })).not.toBeInTheDocument();
  });

  it('shows "Mark as processed" in the footer when canProcess', () => {
    mockedHook.mockReturnValue(
      buildHook({ canAddReproducers: false, canDelete: false, canSubmit: false, canProcess: true }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByRole('button', { name: 'Mark as processed' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });

  it('hides all per-row download buttons when the user cannot download', () => {
    mockedHook.mockReturnValue(buildHook({ canDownload: false, fileCanDownload: false }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByRole('button', { name: /Download repro.jpg/i })).not.toBeInTheDocument();
  });

  it("gates each reproducer's download/delete on that file's own flags", () => {
    const [repro, trace] = buildHook().reproducerFiles;
    mockedHook.mockReturnValue(
      buildHook({
        reproducerFiles: [
          { ...repro, can_delete: false, can_download: true },
          { ...trace, can_delete: true, can_download: false },
        ],
      }),
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByRole('button', { name: /Download repro.jpg/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete repro.jpg/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Download trace.log/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete trace.log/i })).toBeInTheDocument();
  });

  it('downloads a reproducer when its download button is clicked', async () => {
    const download = jest.fn();
    mockedHook.mockReturnValue(buildHook({ download }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: /Download trace.log/i }));

    expect(download).toHaveBeenCalledWith('trace.log');
  });

  it('deletes a single reproducer only after confirming', async () => {
    const deleteFile = jest.fn();
    mockedHook.mockReturnValue(buildHook({ deleteFile }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: /Delete repro.jpg/i }));
    expect(deleteFile).not.toHaveBeenCalled();

    await confirmInDialog(user, 'Delete');
    expect(deleteFile).toHaveBeenCalledWith('repro.jpg');
  });

  it('adds more reproducers through the hidden upload input', async () => {
    const addFiles = jest.fn();
    mockedHook.mockReturnValue(buildHook({ addFiles }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    const file = new File(['a'], 'extra.png', { type: 'image/png' });
    await user.upload(screen.getByTestId('add-reproducer-file-input'), file);

    expect(addFiles).toHaveBeenCalledWith([file]);
  });

  it('deletes the whole submission only after confirming', async () => {
    const deleteWholeSubmission = jest.fn();
    mockedHook.mockReturnValue(buildHook({ deleteWholeSubmission }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: 'Delete all' }));
    expect(deleteWholeSubmission).not.toHaveBeenCalled();

    await confirmInDialog(user, 'Delete all');
    expect(deleteWholeSubmission).toHaveBeenCalledTimes(1);
  });

  it('submits only after confirming', async () => {
    const submit = jest.fn();
    mockedHook.mockReturnValue(buildHook({ submit }));
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(submit).not.toHaveBeenCalled();

    await confirmInDialog(user, 'Submit');
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('marks as processed only after confirming', async () => {
    const process = jest.fn();
    mockedHook.mockReturnValue(
      buildHook({
        canAddReproducers: false,
        canDelete: false,
        canSubmit: false,
        canProcess: true,
        process,
      }),
    );
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    await user.click(screen.getByRole('button', { name: 'Mark as processed' }));
    expect(process).not.toHaveBeenCalled();

    await confirmInDialog(user, 'Mark as processed');
    expect(process).toHaveBeenCalledTimes(1);
  });

  it('renders a loading indicator while loading', () => {
    mockedHook.mockReturnValue(buildHook({ isLoading: true, mainFile: undefined }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders an error alert on error', () => {
    mockedHook.mockReturnValue(buildHook({ isError: true, mainFile: undefined }));
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText(/Could not load the submission/i)).toBeInTheDocument();
  });
});

describe('SubmissionDetails packages', () => {
  const packageSummary = {
    total: 128,
    invalid_purls: 7,
    ecosystems: [
      { ecosystem: 'Java', total: 121 },
      { ecosystem: 'Unknown', total: 7 },
    ],
  };
  const withSummary = () =>
    mockedHook.mockReturnValue(
      buildHook({
        submission: { ...buildHook().submission, package_summary: packageSummary },
      }),
    );

  it('shows the package summary next to the status', () => {
    withSummary();
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByText('128 packages')).toBeInTheDocument();
    expect(screen.getByText('7 invalid')).toBeInTheDocument();
  });

  it('opens on the Reproducers tab by default and lazily mounts Packages', () => {
    withSummary();
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByRole('tab', { name: 'Reproducers (2)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Packages (128)' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(screen.getByText('repro.jpg')).toBeInTheDocument();
    expect(screen.queryByTestId('packages-table')).not.toBeInTheDocument();
  });

  it('switches to the Packages tab and reports the change', async () => {
    const user = userEvent.setup();
    const onTabChange = jest.fn();
    withSummary();
    render(<SubmissionDetails uuid='sub-1' onTabChange={onTabChange} />);

    await user.click(screen.getByRole('tab', { name: 'Packages (128)' }));

    expect(onTabChange).toHaveBeenCalledWith('packages');
    expect(screen.getByTestId('ecosystem-chart')).toBeInTheDocument();
    expect(screen.getByTestId('packages-table')).toHaveTextContent('Java,Unknown');
  });

  it('honours a controlled active tab', () => {
    withSummary();
    render(<SubmissionDetails uuid='sub-1' activeTab='packages' />);

    expect(screen.getByRole('tab', { name: 'Packages (128)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByTestId('packages-table')).toBeInTheDocument();
  });

  it('shows no tabs or summary for submissions without a package summary', () => {
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Reproducers (2)')).toBeInTheDocument();
    expect(screen.queryByText(/invalid/)).not.toBeInTheDocument();
  });
});

describe('SubmissionDetails resend', () => {
  const packageSummary = {
    total: 128,
    invalid_purls: 7,
    ecosystems: [{ ecosystem: 'Java', total: 128 }],
  };
  const withResend = (overrides: Record<string, unknown> = {}) =>
    mockedHook.mockReturnValue(
      buildHook({
        submission: { ...buildHook().submission, package_summary: packageSummary },
        reproducerFiles: [],
        canResend: true,
        invalidPackageCount: 7,
        resend: jest.fn(),
        isResending: false,
        ...overrides,
      }),
    );
  const alert = () => screen.getByTestId('submission-invalid-packages-alert');

  it('explains the invalid packages and offers a resend while it is allowed', () => {
    withResend();
    render(<SubmissionDetails uuid='sub-1' />);

    expect(alert()).toHaveTextContent('7 packages have invalid package URLs');
    expect(alert()).toHaveTextContent(/available only until you add reproducers/);
    expect(within(alert()).getByRole('button', { name: 'Resend corrected report' })).toBeEnabled();
  });

  it('uses the singular for a single invalid package', () => {
    withResend({ invalidPackageCount: 1 });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(alert()).toHaveTextContent('1 package has an invalid package URL');
  });

  it('hides the alert when resend is not allowed (e.g. reproducers were added)', () => {
    withResend({ canResend: false });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByTestId('submission-invalid-packages-alert')).not.toBeInTheDocument();
  });

  it('resends the picked file only after confirming the replacement', async () => {
    const resend = jest.fn();
    withResend({ resend });
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' />);

    const file = new File(['{}'], 'fixed.json', { type: 'application/json' });
    await user.upload(screen.getByTestId('resend-report-file-input'), file);
    expect(resend).not.toHaveBeenCalled();

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('"fixed.json" will be uploaded as a new submission');
    await user.click(within(dialog).getByRole('button', { name: 'Resend' }));

    expect(resend).toHaveBeenCalledWith(file);
  });

  it('disables the resend action while another action runs', () => {
    withResend({ isMutating: true, isResending: true });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(within(alert()).getByRole('button', { name: /Resend corrected report/ })).toBeDisabled();
  });

  it('opens the Packages tab filtered to invalid packages', async () => {
    const onTabChange = jest.fn();
    withResend();
    const user = userEvent.setup();
    render(<SubmissionDetails uuid='sub-1' onTabChange={onTabChange} />);

    await user.click(within(alert()).getByRole('button', { name: 'View invalid packages' }));

    expect(onTabChange).toHaveBeenCalledWith('packages');
    expect(screen.getByTestId('packages-table')).toHaveAttribute('data-validity', 'invalid');
  });
});

describe('SubmissionDetails retention', () => {
  const retention = {
    files_deletion_at: '2026-12-11T10:00:00Z',
    expires_at: '2027-01-18T10:00:00Z',
  };
  const withSubmission = (submission: Record<string, unknown>, overrides = {}) =>
    mockedHook.mockReturnValue(
      buildHook({ submission: { ...buildHook().submission, ...submission }, ...overrides }),
    );

  it('warns a customer about the submit deadline', () => {
    withSubmission({
      retention: {
        ...retention,
        stale_at: '2026-12-04T10:00:00Z',
        warning: {
          level: 'warning',
          reason: 'submit_deadline',
          at: '2026-12-04T10:00:00Z',
          days_remaining: 12,
        },
      },
    });
    render(<SubmissionDetails uuid='sub-1' />);

    const alert = screen.getByTestId('submission-retention-alert');
    expect(alert).toHaveClass('pf-m-warning');
    expect(alert).toHaveTextContent('Submit within 12 days');
    expect(alert).toHaveTextContent(
      'If this submission is not submitted by 04 Dec 2026, it becomes stale',
    );
    expect(screen.queryByTestId('submission-retention-info')).not.toBeInTheDocument();
  });

  it('turns the alert red when the warning is critical', () => {
    withSubmission({
      retention: {
        ...retention,
        warning: {
          level: 'critical',
          reason: 'submit_deadline',
          at: '2026-12-04T10:00:00Z',
          days_remaining: 1,
        },
      },
    });
    render(<SubmissionDetails uuid='sub-1' />);

    const alert = screen.getByTestId('submission-retention-alert');
    expect(alert).toHaveClass('pf-m-danger');
    expect(alert).toHaveTextContent('Submit within 1 day');
  });

  it('warns a customer when the files of a stale submission are about to be deleted', () => {
    withSubmission({
      status: 'stale',
      retention: {
        ...retention,
        warning: {
          level: 'critical',
          reason: 'files_deletion',
          at: '2026-12-11T10:00:00Z',
          days_remaining: 3,
        },
      },
    });
    render(<SubmissionDetails uuid='sub-1' />);

    const alert = screen.getByTestId('submission-retention-alert');
    expect(alert).toHaveTextContent('Files will be deleted in 3 days');
    expect(alert).toHaveTextContent('was not submitted within 45 days');
    // The alert already carries the date, so the info line is not repeated.
    expect(screen.queryByTestId('submission-retention-info')).not.toBeInTheDocument();
  });

  it('warns a TAM about the storage retention of a submitted submission', () => {
    withSubmission({
      status: 'submitted',
      retention: {
        ...retention,
        warning: {
          level: 'warning',
          reason: 'files_deletion',
          at: '2027-01-18T10:00:00Z',
          days_remaining: 10,
        },
      },
    });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByTestId('submission-retention-alert')).toHaveTextContent(
      'Download or process this submission before 18 Jan 2027',
    );
  });

  it('shows when a processed submission will be deleted', () => {
    withSubmission({ status: 'processed', retention });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.getByTestId('submission-retention-info')).toHaveTextContent(
      'Files and package details will be deleted on 11 Dec 2026.',
    );
    expect(screen.queryByTestId('submission-retention-alert')).not.toBeInTheDocument();
  });

  it('shows no retention line for a pending submission without a warning', () => {
    withSubmission({ retention: { ...retention, stale_at: '2026-12-04T10:00:00Z' } });
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByTestId('submission-retention-info')).not.toBeInTheDocument();
    expect(screen.queryByTestId('submission-retention-alert')).not.toBeInTheDocument();
  });

  it('shows a deleted submission without files, tabs or a load error', () => {
    withSubmission(
      {
        status: 'deleted',
        package_summary: { total: 3, invalid_purls: 0, ecosystems: [] },
        retention: { ...retention, deleted_at: '2026-12-12T03:00:00Z' },
      },
      {
        mainFile: undefined,
        reproducerFiles: [],
        canAddReproducers: false,
        canDelete: false,
        canSubmit: false,
        canDownload: false,
      },
    );
    render(<SubmissionDetails uuid='sub-1' />);

    expect(screen.queryByText(/Could not load the submission/i)).not.toBeInTheDocument();
    expect(screen.getByText('RHOSE-4.9.json')).toBeInTheDocument();
    expect(screen.getByText('Deleted')).toBeInTheDocument();
    expect(screen.getByTestId('submission-retention-info')).toHaveTextContent(
      'Files and package details were deleted on 12 Dec 2026.',
    );
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText(/Reproducers/)).not.toBeInTheDocument();
  });
});
