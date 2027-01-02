import { useMemo, useState } from 'react';
import { AlertVariant, ButtonVariant, Stack } from '@patternfly/react-core';
import { WarningModal } from '@patternfly/react-component-groups';

import { LwDataView, type LwDataViewItem } from 'kit/components/assemblies';
import { LwContent } from 'kit/components/primitives';
import useNotification from 'Hooks/useNotification';
import { useAppContext } from 'middleware/AppContext';
import { isFeatureOn } from 'services/Features/FeatureApi';
import {
  downloadSubmissionArchive,
  type ClearinghouseSubmission,
} from 'services/Lightwell/ClearinghouseApi';
import {
  useDeleteSubmissionMutation,
  useSubmissionsListQuery,
} from 'services/Lightwell/ClearinghouseQueries';

import SubmissionDrawer from './SubmissionDrawer';
import { useSubmissionDrawerParams } from '../hooks/useSubmissionDrawerParams';
import { useCurrentUsername } from '../hooks/useCurrentUsername';
import {
  getSubmissionColumns,
  getSubmissionFilename,
  toSubmissionItem,
  type SubmissionItem,
} from '../utils/submissionColumns';

const DEFAULT_PER_PAGE = 20;

/**
 * After deleting rows, clamp the current page to the last page that still holds
 * rows. Without this, deleting the only row on a later page leaves the list query
 * pinned to a now-empty offset: the response reads as an empty list and the
 * pagination that would get the user back is hidden. Mirrors
 * TemplateSystemsTab's calculatePageAfterSystemsDelete.
 */
export const calculatePageAfterDelete = (
  currentPage: number,
  perPage: number,
  totalItems: number,
  deletedItemsCount: number,
) => {
  if (deletedItemsCount <= 0) {
    return currentPage;
  }

  const nextTotalItems = Math.max(0, totalItems - deletedItemsCount);
  const maxPage = Math.max(1, Math.ceil(nextTotalItems / perPage));
  return Math.min(currentPage, maxPage);
};

/**
 * Lists clearinghouse submissions. Clicking a row's name opens that submission in a
 * SubmissionDrawer (an overlay drawer, like the Packages advisory details drawer);
 * the open submission is tracked in the `?submission=<uuid>` URL param. Row actions
 * download the whole submission as a zip or delete it, each per the row's backend
 * `can_download` / `can_delete` flag; an action's column shows only when a row on
 * the page offers it.
 */
const SubmissionsTable = () => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [confirmDelete, setConfirmDelete] = useState<ClearinghouseSubmission | null>(null);

  const { notify } = useNotification();
  const { features } = useAppContext();
  const currentUsername = useCurrentUsername();
  const hasWrite = isFeatureOn(features?.lightwellclearinghouse);
  const hasRead = isFeatureOn(features?.lightwellclearinghouseread);

  const { openUuid, openSubmission, replaceSubmissionLink } = useSubmissionDrawerParams();
  const { data, isLoading, isError } = useSubmissionsListQuery(page, perPage);
  const deleteMutation = useDeleteSubmissionMutation();

  const count = data?.meta?.count ?? 0;
  const items = useMemo(
    () => (data?.data ?? []).map((submission) => toSubmissionItem(submission, currentUsername)),
    [data, currentUsername],
  );

  const showDownload = items.some(({ submission }) => submission.can_download);
  const showDelete = items.some(({ submission }) => submission.can_delete);
  const columns = useMemo(
    () =>
      getSubmissionColumns({
        showCid: hasRead,
        showDownload,
        showDelete,
        isDeleting: deleteMutation.isPending,
      }),
    [hasRead, showDownload, showDelete, deleteMutation.isPending],
  );

  const handleDownload = (submission: ClearinghouseSubmission) =>
    downloadSubmissionArchive(submission.uuid).catch(() =>
      notify({
        variant: AlertVariant.danger,
        title: 'Could not download archive',
        description: 'Please try again.',
      }),
    );

  const handleDelete = (submission: ClearinghouseSubmission) =>
    deleteMutation.mutate(submission.uuid, {
      onSuccess: () => {
        // Clamp before the list refetches, so it never requests a now-empty offset.
        setPage((current) => calculatePageAfterDelete(current, perPage, count, 1));
        notify({ variant: AlertVariant.success, title: 'Submission deleted' });
      },
      onError: () =>
        notify({
          variant: AlertVariant.danger,
          title: 'Could not delete submission',
          description: 'Please try again.',
        }),
    });

  const onItemSelect = (item: LwDataViewItem, key: string) => {
    const { submission } = item as SubmissionItem;
    if (key === 'download') handleDownload(submission);
    else if (key === 'delete') setConfirmDelete(submission);
    // Swapping one open submission for another replaces history, as closing does.
    else openSubmission(submission.uuid, undefined, { replace: replaceSubmissionLink });
  };

  return (
    <SubmissionDrawer>
      <Stack hasGutter data-ouia-component-id='beacon-submissions'>
        <LwContent component='h3'>Submissions</LwContent>
        <LwDataView
          aria-label='Clearinghouse submissions table'
          ouiaId='beacon-submissions-table'
          containerOuiaId='beacon-submissions-data-view'
          // The page's card holds the heading and the table.
          isCardless
          columns={columns}
          items={items}
          onItemSelect={onItemSelect}
          selectedItemId={openUuid || undefined}
          isLoading={isLoading}
          isError={isError}
          errorState={{ titleText: 'Could not load submissions' }}
          // Server-paginated: controlled so a page change refetches. A positive total
          // keeps the pagination even when a later page comes back empty after a delete.
          pagination={{
            itemCount: count,
            page,
            perPage,
            onSetPage: (_event, newPage) => setPage(newPage),
            onPerPageSelect: (_event, newPerPage, newPage) => {
              setPerPage(newPerPage);
              setPage(newPage);
            },
          }}
          emptyState={{
            noData: {
              titleText: 'No submissions yet',
              bodyText: hasWrite
                ? 'Submit a vulnerability findings JSON payload to see it listed here.'
                : "Submissions from customers will appear here once they're received.",
            },
          }}
        />
      </Stack>

      {confirmDelete ? (
        <WarningModal
          isOpen
          title='Delete submission?'
          withCheckbox={false}
          confirmButtonLabel='Delete all'
          confirmButtonVariant={ButtonVariant.danger}
          onConfirm={() => {
            handleDelete(confirmDelete);
            setConfirmDelete(null);
          }}
          onClose={() => setConfirmDelete(null)}
          ouiaId='submissions-delete-confirm'
        >
          {`This permanently deletes "${getSubmissionFilename(confirmDelete)}" and all of its files. This cannot be undone.`}
        </WarningModal>
      ) : null}
    </SubmissionDrawer>
  );
};

export default SubmissionsTable;
