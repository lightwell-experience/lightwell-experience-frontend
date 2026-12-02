import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { ClearinghouseSubmissionFile } from 'services/Lightwell/ClearinghouseApi';

import ReproducerScanStatus from './ReproducerScanStatus';

const zero = { total: 0, emails: 0, home_usernames: 0, credentials: 0, ip_addresses: 0 };

const file = (
  overrides: Partial<ClearinghouseSubmissionFile> = {},
): ClearinghouseSubmissionFile => ({
  uuid: 'f-1',
  filename: 'trace.log',
  username: 'author@example.com',
  created_at: '2026-10-20T10:05:00Z',
  can_delete: true,
  can_download: true,
  ...overrides,
});

describe('ReproducerScanStatus', () => {
  it('renders nothing for files uploaded before scanning existed', () => {
    const { container } = render(<ReproducerScanStatus file={file()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['too_large', 'Not scanned — larger than 10 MiB'],
    ['compressed', 'Not scanned — compressed archive'],
    ['binary', 'Not scanned — not a text file'],
  ] as const)('explains why a file was not scanned (%s)', (reason, text) => {
    render(
      <ReproducerScanStatus
        file={file({ scan_status: 'not_scanned', not_scanned_reason: reason })}
      />,
    );

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('says "Not scanned" when the reason is missing', () => {
    render(<ReproducerScanStatus file={file({ scan_status: 'not_scanned' })} />);

    expect(screen.getByText('Not scanned')).toBeInTheDocument();
  });

  it('notes a scan that flagged nothing without claiming the file is clean', () => {
    render(
      <ReproducerScanStatus file={file({ scan_status: 'scanned', findings_summary: zero })} />,
    );

    expect(screen.getByText('Scanned — nothing flagged')).toBeInTheDocument();
  });

  it('notes that a partly scanned archive only had its text files checked', () => {
    render(
      <ReproducerScanStatus
        file={file({ scan_status: 'partially_scanned', findings_summary: zero })}
      />,
    );

    expect(
      screen.getByText('Partly scanned — nothing flagged in its text files'),
    ).toBeInTheDocument();
  });

  it('shows findings with file-specific copy in the popover', async () => {
    const user = userEvent.setup();
    render(
      <ReproducerScanStatus
        file={file({
          scan_status: 'scanned',
          findings_summary: { ...zero, total: 2, emails: 1, credentials: 1 },
        })}
      />,
    );

    expect(
      screen.getByText('2 possible sensitive items found — review before submitting'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Learn more' }));

    expect(await screen.findByText('Found: 1 email address, 1 credential.')).toBeInTheDocument();
    expect(screen.getByText(/Your file is not changed/)).toBeInTheDocument();
    expect(screen.queryByText(/not text and were not scanned/)).not.toBeInTheDocument();
  });

  it('mentions skipped archive members in the popover for a partial scan with findings', async () => {
    const user = userEvent.setup();
    render(
      <ReproducerScanStatus
        file={file({
          scan_status: 'partially_scanned',
          findings_summary: { ...zero, total: 1, ip_addresses: 1 },
        })}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Learn more' }));

    expect(
      await screen.findByText('Some files in this archive are not text and were not scanned.'),
    ).toBeInTheDocument();
  });
});
