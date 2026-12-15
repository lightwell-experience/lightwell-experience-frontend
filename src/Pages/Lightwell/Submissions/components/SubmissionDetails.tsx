import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AlertActionLink,
  Bullseye,
  ButtonVariant,
  Content,
  Divider,
  Flex,
  FlexItem,
  Icon,
  Label,
  Skeleton,
  Spinner,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { WarningModal } from '@patternfly/react-component-groups';
import { CheckCircleIcon } from '@patternfly/react-icons/dist/esm/icons/check-circle-icon';
import { DownloadIcon } from '@patternfly/react-icons/dist/esm/icons/download-icon';
import { PlusCircleIcon } from '@patternfly/react-icons/dist/esm/icons/plus-circle-icon';
import { TrashIcon } from '@patternfly/react-icons/dist/esm/icons/trash-icon';
import { createUseStyles } from 'react-jss';
import { capitalize } from 'lodash';

import { LwAlert, LwButton, LwTabs } from 'kit/components/primitives';
import type { ClearinghouseSubmissionFile } from 'services/Lightwell/ClearinghouseApi';

import { formatDateDDMMMYYYY } from '../../../../helpers';
import { useSubmissionDetail } from '../hooks/useSubmissionDetail';
import { useCurrentUsername } from '../hooks/useCurrentUsername';
import type { SubmissionDrawerTab } from '../hooks/useSubmissionDrawerParams';
import { usePendingReproducers } from './PendingReproducersContext';
import SubmissionEcosystemChart from './SubmissionEcosystemChart';
import SubmissionPackageSummary, { pluralizePackages } from './SubmissionPackageSummary';
import SubmissionPackagesTable from './SubmissionPackagesTable';
import SubmissionFindingsSummary from './SubmissionFindingsSummary';
import ReproducerScanStatus from './ReproducerScanStatus';
import {
  retentionAlertCopy,
  retentionInfoText,
  submissionStatusColor,
} from '../utils/submissionRetention';

export type SubmissionDetailsProps = {
  /** The submission to render; the component fetches it itself. */
  uuid: string;
  /** Fired after the whole submission is deleted (collapse / close the drawer). */
  onDeleted?: () => void;
  /** Fired after the submission is submitted for validation (close the drawer). */
  onSubmitted?: () => void;
  /** Fired with the replacement's uuid after the report is resent (open it instead). */
  onResent?: (newUuid: string) => void;
  /** Controlled active tab (the drawer keeps it in the URL); falls back to local state. */
  activeTab?: SubmissionDrawerTab;
  onTabChange?: (tab: SubmissionDrawerTab) => void;
};

type ConfirmState = {
  title: string;
  body: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  action: () => void;
};

const useStyles = createUseStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 auto',
    minHeight: 0,
    height: '100%',
  },
  list: {
    flex: '1 1 auto',
    minHeight: 0,
    overflowY: 'auto',
    padding: 'var(--pf-t--global--spacer--md)',
  },
  footer: {
    flex: '0 0 auto',
    borderTop:
      'var(--pf-t--global--border--width--divider--default) solid var(--pf-t--global--border--color--default)',
    padding: 'var(--pf-t--global--spacer--md)',
    background: 'var(--pf-t--global--background--color--primary--default)',
  },
  tabBody: {
    paddingTop: 'var(--pf-t--global--spacer--md)',
  },
  packagesTabBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--pf-t--global--spacer--md)',
    paddingTop: 'var(--pf-t--global--spacer--md)',
  },
});

/**
 * Drawer body for a single clearinghouse submission. The drawer's own head holds
 * the static "Submission details" title; this fills the rest of the panel: a
 * header block (filename — downloadable on its own — status and a one-line
 * package summary, plus a "Download all" archive action), then two tabs:
 * Reproducers (default; the reproducer files with an "Add more reproducers"
 * control) and Packages (a per-ecosystem chart and a filterable package table),
 * above a sticky footer. Submissions created before package parsing have no
 * package summary, so they show the reproducers without tabs. The footer offers
 * delete-all / submit / download-all / "Mark as processed", each shown only when
 * the backend's permission flag for it is set, and is hidden entirely when no
 * action is available. Per-file controls follow each file's own
 * `can_download` / `can_delete` flags.
 *
 * When the report has invalid packageurls and no reproducers yet, a warning
 * alert above the tabs explains the problem and offers to resend a corrected
 * report (which replaces this submission) or jump to the invalid packages.
 *
 * Retention: the backend's per-caller `retention.warning` shows as an inline
 * warning / danger alert under the status row. Without a warning, processed and
 * stale submissions show when their files will be deleted. Deleted submissions
 * have no files or package rows left, so they show only the header and when
 * the files were deleted — no tabs.
 *
 * On mount it also consumes any reproducer files handed over from the Submissions hero
 * (via PendingReproducersContext) and uploads them, showing skeleton rows.
 */
const SubmissionDetails = ({
  uuid,
  onDeleted,
  onSubmitted,
  onResent,
  activeTab,
  onTabChange,
}: SubmissionDetailsProps) => {
  const {
    submission,
    isLoading,
    isError,
    canAddReproducers,
    canDelete,
    canSubmit,
    canProcess,
    canDownload,
    canResend,
    invalidPackageCount,
    mainFile,
    reproducerFiles,
    addFiles,
    deleteFile,
    deleteWholeSubmission,
    submit,
    process,
    resend,
    download,
    downloadArchive,
    isAddingFiles,
    addingCount,
    isMutating,
    isSubmitting,
    isProcessing,
    isDownloadingArchive,
    isResending,
  } = useSubmissionDetail({ uuid, onDeleted, onSubmitted, onResent });

  const { takePending } = usePendingReproducers();
  const currentUsername = useCurrentUsername();
  const classes = useStyles();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resendInputRef = useRef<HTMLInputElement>(null);
  // Bumped by "View invalid packages" to remount the table filtered to invalid ones.
  const [invalidFilterKey, setInvalidFilterKey] = useState(0);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [localTab, setLocalTab] = useState<SubmissionDrawerTab>('reproducers');
  const currentTab = activeTab ?? localTab;
  const handleTabSelect = (tab: SubmissionDrawerTab) => {
    setLocalTab(tab);
    onTabChange?.(tab);
  };

  // Upload any reproducer files handed over from the hero when this drawer opens.
  // `takePending` consumes (clears) the files, so a repeated effect run is a no-op.
  // `addFiles`/`takePending` are stable enough and `takePending` self-clears, so
  // keying this to the uuid is intentional (a re-run would consume nothing).
  useEffect(() => {
    const pending = takePending(uuid);
    if (pending?.length) addFiles(pending);
  }, [uuid]);

  if (isLoading) {
    return (
      <Bullseye>
        <Spinner aria-label='Loading submission' />
      </Bullseye>
    );
  }

  const isDeleted = submission?.status === 'deleted';

  if (isError || !submission || (!mainFile && !isDeleted)) {
    return <Alert variant='danger' isInline isPlain title='Could not load the submission' />;
  }

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selected.length) addFiles(selected);
  };

  const handleResendFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!file) return;
    setConfirm({
      title: 'Replace submission?',
      body: `"${file.name}" will be uploaded as a new submission and this one will be permanently deleted.`,
      confirmLabel: 'Resend',
      confirmVariant: ButtonVariant.danger,
      action: () => resend(file),
    });
  };

  const showInvalidPackages = () => {
    setInvalidFilterKey((key) => key + 1);
    handleTabSelect('packages');
  };

  const confirmDeleteFile = (filename: string) =>
    setConfirm({
      title: 'Delete file?',
      body: `"${filename}" will be permanently removed from this submission.`,
      confirmLabel: 'Delete',
      confirmVariant: ButtonVariant.danger,
      action: () => deleteFile(filename),
    });

  const confirmDeleteAll = () =>
    setConfirm({
      title: 'Delete submission?',
      body: 'This permanently deletes the submission and all of its files. This cannot be undone.',
      confirmLabel: 'Delete all',
      confirmVariant: ButtonVariant.danger,
      action: deleteWholeSubmission,
    });

  const confirmSubmit = () =>
    setConfirm({
      title: 'Submit for structural validation?',
      body: 'After submitting you can no longer add or remove files for this submission.',
      confirmLabel: 'Submit',
      action: submit,
    });

  const confirmProcess = () =>
    setConfirm({
      title: 'Mark as processed?',
      body: 'This marks the submission as processed and records you as the processor.',
      confirmLabel: 'Mark as processed',
      action: process,
    });

  const renderReproducerRow = (file: ClearinghouseSubmissionFile) => {
    let uploadedLabel = 'Successfully uploaded';
    // Don't say "by me": only credit an uploader when it isn't the current user.
    if (file.username && file.username !== currentUsername) uploadedLabel += ` by ${file.username}`;
    if (file.created_at) uploadedLabel += ` at ${formatDateDDMMMYYYY(file.created_at)}`;

    return (
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        gap={{ default: 'gapSm' }}
        flexWrap={{ default: 'nowrap' }}
      >
        {canAddReproducers ? (
          <FlexItem>
            <Icon status='success'>
              <CheckCircleIcon />
            </Icon>
          </FlexItem>
        ) : null}
        <FlexItem grow={{ default: 'grow' }}>
          <Stack>
            <StackItem>
              <Content component='p'>
                <code>{file.filename}</code>
              </Content>
            </StackItem>
            <StackItem>
              <Content component='small'>{uploadedLabel}</Content>
            </StackItem>
            {file.scan_status ? (
              <StackItem>
                <ReproducerScanStatus file={file} />
              </StackItem>
            ) : null}
          </Stack>
        </FlexItem>
        {file.can_download ? (
          <FlexItem>
            <LwButton
              variant='plain'
              isCircle
              aria-label={`Download ${file.filename}`}
              onClick={() => download(file.filename)}
            >
              <DownloadIcon />
            </LwButton>
          </FlexItem>
        ) : null}
        {file.can_delete ? (
          <FlexItem>
            <LwButton
              variant='plain'
              isCircle
              aria-label={`Delete ${file.filename}`}
              isDisabled={isMutating}
              onClick={() => confirmDeleteFile(file.filename)}
            >
              <TrashIcon />
            </LwButton>
          </FlexItem>
        ) : null}
      </Flex>
    );
  };

  const showFooter = canDelete || canSubmit || canProcess || canDownload;
  const packageSummary = submission.package_summary;
  const retentionWarning = submission.retention?.warning;
  const retentionAlert = retentionWarning
    ? retentionAlertCopy(retentionWarning, submission.status)
    : undefined;
  const retentionInfo = retentionInfoText(submission);

  const reproducersSection = (
    <>
      {canAddReproducers ? (
        <StackItem>
          <input
            ref={fileInputRef}
            type='file'
            multiple
            hidden
            data-ouia-component-id='add-reproducer-file-input'
            onChange={handleFilesSelected}
          />
          <LwButton
            variant='link'
            isInline
            icon={<PlusCircleIcon />}
            isDisabled={isMutating}
            onClick={handleUploadClick}
            ouiaId='add-more-reproducers'
          >
            Add more reproducers
          </LwButton>
        </StackItem>
      ) : null}

      {reproducerFiles.length ? (
        reproducerFiles.map((file) => (
          <StackItem key={file.uuid}>{renderReproducerRow(file)}</StackItem>
        ))
      ) : isAddingFiles ? null : (
        <StackItem>
          <Content component='small' data-ouia-component-id='submission-details-empty'>
            No reproducer files have been added to this submission.
          </Content>
        </StackItem>
      )}

      {isAddingFiles
        ? Array.from({ length: Math.max(addingCount, 1) }).map((_, index) => (
            <StackItem key={`uploading-${index}`}>
              <Skeleton width='70%' screenreaderText='Uploading reproducer file' />
            </StackItem>
          ))
        : null}
    </>
  );

  return (
    <div className={classes.root} data-ouia-component-id='submission-details'>
      <div className={classes.list}>
        <Stack hasGutter>
          <StackItem>
            <Content component='small'>Filename</Content>
          </StackItem>
          <StackItem>
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              gap={{ default: 'gapSm' }}
              flexWrap={{ default: 'nowrap' }}
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
            >
              <FlexItem>
                <code>{mainFile?.can_download ? mainFile.filename : submission.name}</code>
              </FlexItem>
              {mainFile?.can_download ? (
                <FlexItem>
                  <LwButton
                    variant='plain'
                    isCircle
                    aria-label={`Download ${mainFile.filename}`}
                    onClick={() => download(mainFile.filename)}
                  >
                    <DownloadIcon />
                  </LwButton>
                </FlexItem>
              ) : null}
            </Flex>
          </StackItem>
          <StackItem>
            <Flex gap={{ default: 'gapSm' }} alignItems={{ default: 'alignItemsCenter' }}>
              <FlexItem>
                <Content component='small'>Status:</Content>
              </FlexItem>
              <FlexItem>
                <Label isCompact color={submissionStatusColor[submission.status]}>
                  {capitalize(submission.status)}
                </Label>
              </FlexItem>
              {packageSummary ? (
                <FlexItem>
                  <SubmissionPackageSummary summary={packageSummary} />
                </FlexItem>
              ) : null}
            </Flex>
          </StackItem>

          {retentionWarning ? (
            <StackItem>
              <LwAlert
                variant={retentionWarning.level === 'critical' ? 'danger' : 'warning'}
                isInline
                title={retentionAlert?.title}
                ouiaId='submission-retention-alert'
              >
                {retentionAlert?.body}
              </LwAlert>
            </StackItem>
          ) : retentionInfo ? (
            <StackItem>
              <Content component='small' data-ouia-component-id='submission-retention-info'>
                {retentionInfo}
              </Content>
            </StackItem>
          ) : null}

          {submission.findings_summary?.total ? (
            <StackItem>
              <SubmissionFindingsSummary summary={submission.findings_summary} />
            </StackItem>
          ) : null}

          {canResend ? (
            <StackItem>
              <input
                ref={resendInputRef}
                type='file'
                accept='.json,application/json'
                hidden
                data-ouia-component-id='resend-report-file-input'
                onChange={handleResendFileSelected}
              />
              <Alert
                variant='warning'
                isInline
                title={`${pluralizePackages(invalidPackageCount)} ${invalidPackageCount === 1 ? 'has an invalid package URL' : 'have invalid package URLs'}`}
                actionLinks={
                  <>
                    <AlertActionLink
                      isLoading={isResending}
                      isDisabled={isMutating}
                      onClick={() => resendInputRef.current?.click()}
                      ouiaId='resend-report'
                    >
                      Resend corrected report
                    </AlertActionLink>
                    <AlertActionLink onClick={showInvalidPackages} ouiaId='view-invalid-packages'>
                      View invalid packages
                    </AlertActionLink>
                  </>
                }
                ouiaId='submission-invalid-packages-alert'
              >
                Fix the report and resend it. The corrected file replaces this submission. Resend is
                available only until you add reproducers.
              </Alert>
            </StackItem>
          ) : null}

          {isDeleted ? null : (
            <StackItem>
              <Divider />
            </StackItem>
          )}

          {isDeleted ? null : packageSummary ? (
            <StackItem>
              <LwTabs
                activeKey={currentTab}
                onSelect={(key) => handleTabSelect(key as SubmissionDrawerTab)}
                mountOnEnter
                aria-label='Submission details tabs'
                ouiaId='submission-details-tabs'
                items={[
                  {
                    eventKey: 'reproducers',
                    title: `Reproducers (${reproducerFiles.length})`,
                    ouiaId: 'submission-details-tab-reproducers',
                    content: (
                      <Stack hasGutter className={classes.tabBody}>
                        {reproducersSection}
                      </Stack>
                    ),
                  },
                  {
                    eventKey: 'packages',
                    title: `Packages (${packageSummary.total})`,
                    ouiaId: 'submission-details-tab-packages',
                    content: (
                      <div className={classes.packagesTabBody}>
                        {packageSummary.ecosystems.length ? (
                          <SubmissionEcosystemChart ecosystems={packageSummary.ecosystems} />
                        ) : null}
                        <SubmissionPackagesTable
                          key={invalidFilterKey}
                          resetKey={currentTab}
                          initialValidity={invalidFilterKey ? ['invalid'] : undefined}
                          uuid={uuid}
                          ecosystems={packageSummary.ecosystems.map(({ ecosystem }) => ecosystem)}
                        />
                      </div>
                    ),
                  },
                ]}
              />
            </StackItem>
          ) : (
            <>
              <StackItem>
                <Content component='h4'>Reproducers ({reproducerFiles.length})</Content>
              </StackItem>
              {reproducersSection}
            </>
          )}
        </Stack>
      </div>

      {showFooter ? (
        <div className={classes.footer}>
          <Flex
            justifyContent={{ default: 'justifyContentFlexEnd' }}
            alignItems={{ default: 'alignItemsCenter' }}
            spaceItems={{ default: 'spaceItemsSm' }}
          >
            {canDelete ? (
              <FlexItem>
                <LwButton
                  variant='danger'
                  isDisabled={isMutating}
                  onClick={confirmDeleteAll}
                  ouiaId='delete-all'
                >
                  Delete all
                </LwButton>
              </FlexItem>
            ) : null}
            {canSubmit ? (
              <FlexItem>
                <LwButton
                  variant='primary'
                  isLoading={isSubmitting}
                  isDisabled={isMutating}
                  onClick={confirmSubmit}
                  ouiaId='submit-for-validation'
                >
                  Submit
                </LwButton>
              </FlexItem>
            ) : null}
            {canDownload ? (
              <FlexItem>
                <LwButton
                  variant='secondary'
                  icon={isDownloadingArchive ? undefined : <DownloadIcon />}
                  isLoading={isDownloadingArchive}
                  isDisabled={isDownloadingArchive}
                  onClick={downloadArchive}
                  ouiaId='download-archive'
                >
                  Download all
                </LwButton>
              </FlexItem>
            ) : null}
            {canProcess ? (
              <FlexItem>
                <LwButton
                  variant='primary'
                  isLoading={isProcessing}
                  isDisabled={isMutating}
                  onClick={confirmProcess}
                  ouiaId='mark-processed'
                >
                  Mark as processed
                </LwButton>
              </FlexItem>
            ) : null}
          </Flex>
        </div>
      ) : null}

      {confirm ? (
        <WarningModal
          isOpen
          title={confirm.title}
          withCheckbox={false}
          confirmButtonLabel={confirm.confirmLabel}
          confirmButtonVariant={confirm.confirmVariant ?? ButtonVariant.primary}
          onConfirm={() => {
            confirm.action();
            setConfirm(null);
          }}
          onClose={() => setConfirm(null)}
          ouiaId='submission-details-confirm'
        >
          {confirm.body}
        </WarningModal>
      ) : null}
    </div>
  );
};

export default SubmissionDetails;
