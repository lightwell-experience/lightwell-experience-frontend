import type { ClearinghouseRetentionWarning } from 'services/Lightwell/ClearinghouseApi';

import {
  retentionAlertCopy,
  retentionCountdownText,
  retentionInfoText,
} from './submissionRetention';

const warning = (overrides: Partial<ClearinghouseRetentionWarning> = {}) =>
  ({
    level: 'warning',
    reason: 'submit_deadline',
    at: '2026-12-04T10:00:00Z',
    days_remaining: 5,
    ...overrides,
  }) as ClearinghouseRetentionWarning;

const submission = (status: string, retention?: Record<string, unknown>) =>
  ({ uuid: 'sub-1', status, retention }) as unknown as Parameters<typeof retentionInfoText>[0];

describe('retentionCountdownText', () => {
  it.each([
    ['submit_deadline', 5, 'Becomes stale in 5 days'],
    ['submit_deadline', 1, 'Becomes stale in 1 day'],
    ['submit_deadline', 0, 'Submission deadline passed'],
    ['files_deletion', 3, 'Files deleted in 3 days'],
    ['files_deletion', 0, 'Files due for deletion'],
  ] as const)('%s with %d days → "%s"', (reason, days, text) => {
    expect(retentionCountdownText(warning({ reason, days_remaining: days }))).toBe(text);
  });
});

describe('retentionAlertCopy', () => {
  it('asks the customer to submit before the deadline', () => {
    expect(retentionAlertCopy(warning(), 'pending')).toEqual({
      title: 'Submit within 5 days',
      body: 'If this submission is not submitted by 04 Dec 2026, it becomes stale and can no longer be submitted. Its files are deleted 7 days later.',
    });
    expect(retentionAlertCopy(warning({ days_remaining: 1 }), 'pending').title).toBe(
      'Submit within 1 day',
    );
  });

  it('reports a passed deadline while the submission is still pending', () => {
    // days_remaining is rounded up by the backend, so 0 means the deadline already passed.
    expect(retentionAlertCopy(warning({ days_remaining: 0 }), 'pending')).toEqual({
      title: 'Submission deadline passed',
      body: 'This submission was not submitted by 04 Dec 2026 and can no longer be submitted. Its files are deleted 7 days later.',
    });
  });

  it('reports overdue files deletion', () => {
    const copy = retentionAlertCopy(
      warning({ reason: 'files_deletion', days_remaining: 0 }),
      'stale',
    );
    expect(copy.title).toBe('Files are due for deletion');
  });

  it('explains files deletion for a stale submission', () => {
    const copy = retentionAlertCopy(warning({ reason: 'files_deletion' }), 'stale');
    expect(copy.title).toBe('Files will be deleted in 5 days');
    expect(copy.body).toContain('was not submitted within 45 days');
  });

  it('explains storage retention for a submitted submission', () => {
    const copy = retentionAlertCopy(
      warning({ reason: 'files_deletion', at: '2027-01-18T10:00:00Z' }),
      'submitted',
    );
    expect(copy.body).toBe(
      'Uploaded files are kept for 90 days. Download or process this submission before 18 Jan 2027.',
    );
  });
});

describe('retentionInfoText', () => {
  const retention = {
    files_deletion_at: '2026-12-11T10:00:00Z',
    expires_at: '2027-01-18T10:00:00Z',
  };

  it.each(['processed', 'stale'])('reports the scheduled deletion of a %s submission', (status) => {
    expect(retentionInfoText(submission(status, retention))).toBe(
      'Files and package details will be deleted on 11 Dec 2026.',
    );
  });

  it('reports when a deleted submission lost its files', () => {
    expect(
      retentionInfoText(
        submission('deleted', { ...retention, deleted_at: '2026-12-12T03:00:00Z' }),
      ),
    ).toBe('Files and package details were deleted on 12 Dec 2026.');
  });

  it.each(['pending', 'submitted'])('reports nothing for a %s submission', (status) => {
    expect(retentionInfoText(submission(status, retention))).toBeUndefined();
  });

  it('reports nothing without retention', () => {
    expect(retentionInfoText(submission('processed'))).toBeUndefined();
  });
});
