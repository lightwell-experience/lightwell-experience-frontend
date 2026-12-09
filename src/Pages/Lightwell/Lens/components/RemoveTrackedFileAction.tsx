import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertVariant, ButtonVariant } from '@patternfly/react-core';
import { WarningModal } from '@patternfly/react-component-groups';
import useNotification from 'Hooks/useNotification';
import useErrorNotification from 'Hooks/useErrorNotification';
import type { CoverageReportSessionResponse } from 'services/Lightwell/CoverageReportsApi';
import { useUpdateCoverageReportSessionMutation } from 'services/Lightwell/CoverageReportsQueries';
import { LIGHTWELL_LENS_USE_MOCK } from '../../constants';
import {
  updateMockSession,
  MOCK_COVERAGE_REPORT_SESSIONS_QUERY_KEY,
} from '../../mockCoverageAnalysis';
import { RhUiMinusCircleIcon } from '@patternfly/react-icons/dist/esm/icons/rh-ui-minus-circle-icon';

import { LwButton, LwTooltip } from 'kit/components/primitives';

type RemoveTrackedFileActionProps = {
  session: Pick<CoverageReportSessionResponse, 'uuid' | 'display_name'>;
  onRemoved?: () => void;
};

const RemoveTrackedFileAction = ({ session, onRemoved }: RemoveTrackedFileActionProps) => {
  const [isOpen, setOpen] = useState(false);
  const updateSession = useUpdateCoverageReportSessionMutation();
  const queryClient = useQueryClient();
  const { notify } = useNotification();
  const errorNotifier = useErrorNotification();

  const confirm = () => {
    if (updateSession.isPending) return;
    const patch = { tracking_enabled: false } as const;

    const onSuccess = () => {
      setOpen(false);
      notify({ variant: AlertVariant.success, title: 'File removed from tracked files' });
      onRemoved?.();
    };

    const onError = (err: unknown) =>
      errorNotifier(
        'Unable to remove file from tracked files',
        'The change could not be saved. Try again.',
        err,
        'remove-from-tracked-files-error',
      );

    if (LIGHTWELL_LENS_USE_MOCK) {
      try {
        updateMockSession(session.uuid, patch);
        void queryClient.invalidateQueries({ queryKey: [MOCK_COVERAGE_REPORT_SESSIONS_QUERY_KEY] });
        onSuccess();
      } catch (err) {
        onError(err);
      }
      return;
    }

    updateSession.mutate({ uuid: session.uuid, ...patch }, { onSuccess, onError });
  };

  return (
    <>
      <LwTooltip content='Remove from tracked files'>
        <LwButton
          isCircle
          variant='plain'
          aria-label={`Remove ${session.display_name} from tracked files`}
          ouiaId='lens-remove-from-tracked-files'
          onClick={() => setOpen(true)}
        >
          <RhUiMinusCircleIcon />
        </LwButton>
      </LwTooltip>
      <WarningModal
        isOpen={isOpen}
        title='Remove from tracked files?'
        withCheckbox={false}
        confirmButtonLabel='Remove'
        confirmButtonVariant={ButtonVariant.danger}
        onConfirm={confirm}
        onClose={() => {
          if (!updateSession.isPending) setOpen(false);
        }}
        ouiaId='lens-remove-from-tracked-files-confirm'
      >
        This removes &quot;{session.display_name}&quot; from your tracked files, but does not delete
        the uploaded file or its report history. It will no longer be checked for coverage
        improvements. To track it again, re-upload the file with tracking enabled.
      </WarningModal>
    </>
  );
};
export default RemoveTrackedFileAction;
