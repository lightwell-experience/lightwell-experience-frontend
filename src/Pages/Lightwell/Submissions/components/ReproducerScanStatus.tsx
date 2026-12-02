import { Content } from '@patternfly/react-core';

import type {
  ClearinghouseFileNotScannedReason,
  ClearinghouseSubmissionFile,
} from 'services/Lightwell/ClearinghouseApi';

import SubmissionFindingsSummary from './SubmissionFindingsSummary';

const notScannedReasonText: Record<ClearinghouseFileNotScannedReason, string> = {
  too_large: 'larger than 10 MiB',
  compressed: 'compressed archive',
  binary: 'not a text file',
};

export type ReproducerScanStatusProps = {
  file: ClearinghouseSubmissionFile;
};

/**
 * One line on a reproducer row about the backend's automatic scan of that file:
 * - findings → the same "possible sensitive items" line + popover as the report;
 * - scanned, nothing found → "Scanned — nothing flagged" (partly scanned archives
 *   say only their text files were checked);
 * - not scanned → why (too large / compressed / binary).
 * Renders nothing for files uploaded before scanning existed (no `scan_status`).
 */
const ReproducerScanStatus = ({ file }: ReproducerScanStatusProps) => {
  const { scan_status: status, not_scanned_reason: reason, findings_summary: summary } = file;
  if (!status) return null;

  const ouiaId = `reproducer-scan-status-${file.uuid}`;

  if (status === 'not_scanned') {
    return (
      <Content component='small' data-ouia-component-id={ouiaId}>
        {reason && notScannedReasonText[reason]
          ? `Not scanned — ${notScannedReasonText[reason]}`
          : 'Not scanned'}
      </Content>
    );
  }

  const isPartial = status === 'partially_scanned';

  if (summary?.total) {
    return (
      <SubmissionFindingsSummary
        summary={summary}
        subject='file'
        isPartial={isPartial}
        ouiaId={ouiaId}
      />
    );
  }

  return (
    <Content component='small' data-ouia-component-id={ouiaId}>
      {isPartial
        ? 'Partly scanned — nothing flagged in its text files'
        : 'Scanned — nothing flagged'}
    </Content>
  );
};

export default ReproducerScanStatus;
