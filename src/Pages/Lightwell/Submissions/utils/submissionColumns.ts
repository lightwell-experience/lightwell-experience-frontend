import { DownloadIcon } from '@patternfly/react-icons/dist/esm/icons/download-icon';
import { TrashIcon } from '@patternfly/react-icons/dist/esm/icons/trash-icon';

import type {
  LwDataViewColumn,
  LwDataViewIndicator,
  LwDataViewItem,
} from 'kit/components/assemblies';
import type { ClearinghouseSubmission } from 'services/Lightwell/ClearinghouseApi';

import { retentionAlertCopy, retentionCountdownText } from './submissionRetention';

const SUBMISSION_MAIN_FILENAME = 'submission.json';

/** The submission's report name, else its main file's name. */
export const getSubmissionFilename = (submission: ClearinghouseSubmission) => {
  if (submission.name) return submission.name;
  const files = submission.files ?? [];
  const main = files.find((file) => file.filename === SUBMISSION_MAIN_FILENAME) ?? files[0];
  return main?.filename ?? SUBMISSION_MAIN_FILENAME;
};

/**
 * Submissions column catalog (D31). The name opens the submission drawer. Dates are
 * timestamps with "by <author>" under them; the created date carries the retention
 * warning (every retention deadline counts from creation). CID is for clearinghouse read
 * users, the same gate the backend uses to fill it. Download and delete are row actions,
 * each column shown only when a row on the page offers it.
 */
export const getSubmissionColumns = ({
  showCid,
  showDownload,
  showDelete,
  isDeleting,
}: {
  showCid: boolean;
  showDownload: boolean;
  showDelete: boolean;
  isDeleting: boolean;
}): LwDataViewColumn[] => [
  { key: 'name', header: 'Name', cell: { type: 'link', opens: 'drawer', label: 'name' } },
  { key: 'cid', header: 'CID', isShown: showCid },
  { key: 'status', header: 'Status', cell: { type: 'statusLabel' } },
  {
    key: 'created',
    header: 'Created',
    cell: { type: 'timestamp', detail: 'createdBy', indicator: 'retention' },
  },
  { key: 'submitted', header: 'Submitted', cell: { type: 'timestamp', detail: 'submittedBy' } },
  { key: 'processed', header: 'Processed', cell: { type: 'timestamp', detail: 'processedBy' } },
  {
    key: 'download',
    header: '',
    cell: { control: { kind: 'icon', icon: DownloadIcon, label: 'downloadLabel' } },
    isShown: showDownload,
    props: { screenReaderText: 'Download' },
  },
  {
    key: 'delete',
    header: '',
    cell: {
      control: {
        kind: 'icon',
        icon: TrashIcon,
        label: 'deleteLabel',
        opens: 'dialog',
        isDisabled: isDeleting,
      },
    },
    isShown: showDelete,
    props: { screenReaderText: 'Delete' },
  },
];

/** The retention warning as a glyph beside the created date: countdown as its name, the full copy on hover. */
const retentionIndicator = ({
  retention,
  status,
}: ClearinghouseSubmission): LwDataViewIndicator | undefined => {
  const warning = retention?.warning;
  if (!warning) return undefined;
  const { title, body } = retentionAlertCopy(warning, status);
  return {
    status: warning.level === 'critical' ? 'retentionCritical' : 'retentionWarning',
    label: retentionCountdownText(warning),
    tooltip: `${title}. ${body}`,
  };
};

export type SubmissionItem = LwDataViewItem & { submission: ClearinghouseSubmission };

/**
 * A submission as an `LwDataView` record. "by <author>" is left out when the author is
 * the current user (no "by me"). Row actions follow the backend's per-caller flags.
 */
export function toSubmissionItem(
  submission: ClearinghouseSubmission,
  currentUsername?: string,
): SubmissionItem {
  const filename = getSubmissionFilename(submission);
  const by = (author?: string) =>
    author && author !== currentUsername ? `by ${author}` : undefined;

  return {
    id: submission.uuid,
    submission,
    name: filename,
    cid: submission.cid,
    status: submission.status,
    created: submission.created_at,
    createdBy: by(submission.username),
    retention: retentionIndicator(submission),
    submitted: submission.submitted_at,
    submittedBy: submission.submitted_at ? by(submission.submitted_by) : undefined,
    processed: submission.processed_at,
    processedBy: submission.processed_at ? by(submission.processed_by) : undefined,
    downloadLabel: submission.can_download ? `Download ${filename}` : undefined,
    deleteLabel: submission.can_delete ? `Delete ${filename}` : undefined,
  };
}
