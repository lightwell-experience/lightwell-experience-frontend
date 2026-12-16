import type {
  ClearinghouseRetentionWarning,
  ClearinghouseSubmission,
  SubmissionStatus,
} from 'services/Lightwell/ClearinghouseApi';

import { formatDateDDMMMYYYY } from '../../../../helpers';

// Mirrors the backend timeframes (content-sources-backend pkg/api ClearinghouseSubmitWindowDays,
// ClearinghousePurgeGraceDays, ClearinghouseS3RetentionDays). Copy only — the backend computes
// every date and warning.
const SUBMIT_WINDOW_DAYS = 45;
const PURGE_GRACE_DAYS = 7;
const STORAGE_RETENTION_DAYS = 90;

/** Status → PF Label color. Stale and deleted are terminal states with no action left. */
export const submissionStatusColor: Record<SubmissionStatus, 'blue' | 'green' | 'grey'> = {
  pending: 'blue',
  submitted: 'green',
  processed: 'grey',
  stale: 'grey',
  deleted: 'grey',
};

const inDays = (days: number) => `in ${days} ${days === 1 ? 'day' : 'days'}`;

/**
 * The backend rounds `days_remaining` up, so it is 0 only once `at` has passed:
 * the deadline is over, but the periodic cleanup has not changed the status yet.
 */
const isPastDue = ({ days_remaining }: ClearinghouseRetentionWarning) => days_remaining <= 0;

/** Short countdown for the table status cell, e.g. "Becomes stale in 5 days". */
export const retentionCountdownText = (warning: ClearinghouseRetentionWarning) => {
  const pastDue = isPastDue(warning);
  if (warning.reason === 'submit_deadline') {
    return pastDue
      ? 'Submission deadline passed'
      : `Becomes stale ${inDays(warning.days_remaining)}`;
  }
  return pastDue ? 'Files due for deletion' : `Files deleted ${inDays(warning.days_remaining)}`;
};

/** Title and body for the drawer's retention alert. */
export const retentionAlertCopy = (
  warning: ClearinghouseRetentionWarning,
  status: SubmissionStatus,
): { title: string; body: string } => {
  const date = formatDateDDMMMYYYY(warning.at);
  const days = warning.days_remaining;
  const pastDue = isPastDue(warning);

  if (warning.reason === 'submit_deadline') {
    if (pastDue) {
      return {
        title: 'Submission deadline passed',
        body: `This submission was not submitted by ${date} and can no longer be submitted. Its files are deleted ${PURGE_GRACE_DAYS} days later.`,
      };
    }
    return {
      title: `Submit within ${days} ${days === 1 ? 'day' : 'days'}`,
      body: `If this submission is not submitted by ${date}, it becomes stale and can no longer be submitted. Its files are deleted ${PURGE_GRACE_DAYS} days later.`,
    };
  }

  const title = pastDue ? 'Files are due for deletion' : `Files will be deleted ${inDays(days)}`;
  if (status === 'stale') {
    return {
      title,
      body: `This submission was not submitted within ${SUBMIT_WINDOW_DAYS} days. Its files and package details will be deleted on ${date}.`,
    };
  }
  return {
    title,
    body: `Uploaded files are kept for ${STORAGE_RETENTION_DAYS} days. Download or process this submission before ${date}.`,
  };
};

/**
 * Neutral retention line for processed, stale and deleted submissions, or undefined
 * when the status has no scheduled deletion to report (pending / submitted rely on
 * the warning alone).
 */
export const retentionInfoText = ({ status, retention }: ClearinghouseSubmission) => {
  if (!retention) return undefined;
  if (status === 'deleted') {
    const deletedAt = retention.deleted_at ?? retention.files_deletion_at;
    return `Files and package details were deleted on ${formatDateDDMMMYYYY(deletedAt)}.`;
  }
  if (status === 'processed' || status === 'stale') {
    return `Files and package details will be deleted on ${formatDateDDMMMYYYY(retention.files_deletion_at)}.`;
  }
  return undefined;
};
