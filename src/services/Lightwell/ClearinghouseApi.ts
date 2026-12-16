import axios from 'axios';

import { Links, Meta } from './types';

export const CLEARINGHOUSE_SUBMISSIONS_PATH = '/api/lightwell/v0.1/clearinghouse/submissions';

// `stale`: a pending submission that was not submitted within the submit window.
// `deleted`: its files and parsed packages were removed after retention ended; the
// submission itself is kept, and submitted_at / processed_at show how far it got.
export type SubmissionStatus = 'pending' | 'submitted' | 'processed' | 'stale' | 'deleted';

export type ClearinghouseRetentionWarningLevel = 'warning' | 'critical';

// `submit_deadline` counts down to retention.stale_at; `files_deletion` counts down
// to retention.files_deletion_at or retention.expires_at.
export type ClearinghouseRetentionWarningReason = 'submit_deadline' | 'files_deletion';

// Retention warning for the caller, computed by the backend. Customers are warned
// about the submit deadline of a pending submission and the files deletion of a
// stale one; clearinghouse read users about the storage retention of a submitted one.
export type ClearinghouseRetentionWarning = {
  level: ClearinghouseRetentionWarningLevel;
  reason: ClearinghouseRetentionWarningReason;
  // The time the warning counts down to.
  at: string;
  // Days until `at`, rounded up. Zero once `at` has passed.
  days_remaining: number;
};

export type ClearinghouseRetention = {
  // When a pending submission becomes stale if not submitted. Only while pending.
  stale_at?: string;
  // When files and parsed packages will be (or were) deleted if the status does not
  // change. Deletion runs periodically, so it can happen a few hours later.
  files_deletion_at: string;
  // When storage retention deletes the files whatever the status.
  expires_at: string;
  // When files and parsed packages were deleted. Only when status is `deleted`.
  deleted_at?: string;
  // Absent when there is nothing to warn this caller about.
  warning?: ClearinghouseRetentionWarning;
};

export type ClearinghouseSubmissionFile = {
  uuid: string;
  filename: string;
  // Author of this file (backend field `username`).
  username: string;
  created_at: string;
  // True for the main report file; the rest are reproducers.
  submission?: boolean;
  // How much of this reproducer was scanned for possible personal data and
  // secrets. Only UTF-8 text files and plain uncompressed tar archives of up to
  // 10 MiB are scanned; `partially_scanned` is a tar whose non-text members were
  // skipped. Absent for the main report (its findings are on the submission) and
  // for files uploaded before scanning was added.
  scan_status?: ClearinghouseFileScanStatus;
  // Why the file was not scanned. Present only when scan_status is `not_scanned`.
  not_scanned_reason?: ClearinghouseFileNotScannedReason;
  // Possible findings in the scanned content; the file is stored unchanged.
  // Present when scan_status is `scanned` or `partially_scanned`.
  findings_summary?: ClearinghouseFindingsSummary;
  // Caller permissions for this file, computed by the backend.
  can_delete: boolean;
  can_download: boolean;
};

export type ClearinghouseFileScanStatus = 'scanned' | 'partially_scanned' | 'not_scanned';

export type ClearinghouseFileNotScannedReason = 'too_large' | 'compressed' | 'binary';

export type ClearinghouseSubmission = {
  uuid: string;
  status: SubmissionStatus;
  created_at: string;
  // Author of the submission (backend field `username`).
  username: string;
  // Original uploaded report name (e.g. "RHOSE-4.9.json" or "RHOSE-4.9.csv"); stored as submission.json.
  name?: string;
  org_id?: string;
  files?: ClearinghouseSubmissionFile[];
  vulnerability_count?: number;
  error_message?: string;
  // Recorded when the author finalizes the submission (`pending` → `submitted`).
  submitted_at?: string;
  submitted_by?: string;
  processed_at?: string;
  processed_by?: string;
  // Caller permissions for this submission, computed by the backend. The UI
  // shows controls from these flags instead of re-deriving the rules.
  can_delete: boolean;
  can_download: boolean;
  can_add_reproducers: boolean;
  can_submit: boolean;
  can_process: boolean;
  // Customer identifier. Populated on list and get only for clearinghouse read users.
  cid?: string;
  // Per-ecosystem breakdown of the unique packages in the report. Absent for
  // submissions created before the backend started parsing packages.
  package_summary?: ClearinghousePackageSummary;
  // Counts of possible personal data and secrets the backend found when scanning
  // the report. The report is stored unchanged; counts can include false
  // positives and zero does not prove the report holds no sensitive data.
  // Absent for submissions created before the backend started scanning.
  findings_summary?: ClearinghouseFindingsSummary;
  // When the submission's files are deleted, and the warning to show the caller.
  // Optional so the UI tolerates a backend that does not send it yet.
  retention?: ClearinghouseRetention;
};

export type ClearinghouseFindingsSummary = {
  // Findings across all kinds; every occurrence is counted.
  total: number;
  emails: number;
  // Usernames in home directory paths such as /home/<user>.
  home_usernames: number;
  // Tokens, keys, passwords and other credentials.
  credentials: number;
  // IPv4 and IPv6 addresses.
  ip_addresses: number;
};

export type ClearinghousePackageEcosystemSummary = {
  ecosystem: string;
  total: number;
};

export type ClearinghousePackageSummary = {
  // Unique packages (by ecosystem, namespace, name and version).
  total: number;
  // Unique packageurls that don't parse as a Package URL or have no version.
  invalid_purls: number;
  // Largest first.
  ecosystems: ClearinghousePackageEcosystemSummary[];
};

export type ClearinghouseInvalidReason = 'not_a_purl' | 'missing_version';

export type ClearinghouseSubmissionPackage = {
  // The packageurl as submitted.
  packageurl: string;
  // `Unknown` when the packageurl does not parse as a Package URL.
  ecosystem: string;
  // Includes the namespace; empty when the packageurl does not parse.
  name: string;
  // Empty when the packageurl does not parse or has no version.
  version: string;
  valid_purl: boolean;
  invalid_reason?: ClearinghouseInvalidReason;
  // Human-readable explanation, such as the Package URL parser error.
  invalid_detail?: string;
};

export type ClearinghouseSubmissionPackageFilters = {
  ecosystem?: string[];
  // Only valid (true) or only invalid (false) packages; omit for both.
  valid_purl?: boolean;
};

export type ClearinghouseSubmissionPackageListResponse = {
  data: ClearinghouseSubmissionPackage[];
  meta: Meta;
  links: Links;
};

export type ClearinghouseSubmissionListResponse = {
  data: ClearinghouseSubmission[];
  meta: Meta;
  links: Links;
};

/** Read a file's contents as text (File.text() isn't available in all environments). */
const readFileAsText = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });

/**
 * Create a pending submission from a single JSON or CSV file.
 *
 * - JSON: the file's contents are posted as the JSON request body with the uploaded
 *   filename added as a top-level `name`.
 * - CSV: the file is posted as multipart form data (`file` + `name`) to `/create/csv`;
 *   the backend converts it to the same intake JSON and stores it as submission.json.
 *
 * Either way the backend returns the new submission's metadata, including the author's
 * username.
 */
export const createSubmission = async (file: File): Promise<ClearinghouseSubmission> => {
  if (file.name.toLowerCase().endsWith('.csv')) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('name', file.name);

    const { data } = await axios.post<ClearinghouseSubmission>(
      `${CLEARINGHOUSE_SUBMISSIONS_PATH}/create/csv`,
      formData,
    );
    return data;
  }

  const contents = await readFileAsText(file);
  const payload = { ...JSON.parse(contents), name: file.name };

  const { data } = await axios.post<ClearinghouseSubmission>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/create`,
    payload,
  );
  return data;
};

/** List submissions for the org. File contents are not included. */
export const listSubmissions = async (
  limit = 100,
  offset = 0,
): Promise<ClearinghouseSubmissionListResponse> => {
  const { data } = await axios.get<ClearinghouseSubmissionListResponse>(
    CLEARINGHOUSE_SUBMISSIONS_PATH,
    { params: { limit, offset } },
  );
  return data;
};

/** Fetch a single submission by uuid. File contents are not included. */
export const getSubmission = async (uuid: string): Promise<ClearinghouseSubmission> => {
  const { data } = await axios.get<ClearinghouseSubmission>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}`,
  );
  return data;
};

/** List the unique packages referenced by a submission's report, in first-seen order. */
export const listSubmissionPackages = async (
  uuid: string,
  limit = 100,
  offset = 0,
  filters: ClearinghouseSubmissionPackageFilters = {},
): Promise<ClearinghouseSubmissionPackageListResponse> => {
  const { data } = await axios.get<ClearinghouseSubmissionPackageListResponse>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/packages`,
    {
      params: {
        limit,
        offset,
        ecosystem: filters.ecosystem?.length ? filters.ecosystem.join(',') : undefined,
        valid_purl: filters.valid_purl,
      },
    },
  );
  return data;
};

/** Add one or more files (e.g. reproducers) to a pending submission. */
export const addSubmissionFiles = async (
  uuid: string,
  files: File[],
): Promise<ClearinghouseSubmission> => {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const { data } = await axios.post<ClearinghouseSubmission>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/files`,
    formData,
  );
  return data;
};

/**
 * Delete a single file from a pending submission. Deleting `submission.json`
 * removes the whole submission.
 */
export const deleteSubmissionFile = async (uuid: string, filename: string): Promise<void> => {
  await axios.delete(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/files/${encodeURIComponent(filename)}`,
  );
};

/** Delete a whole pending submission and all of its files. */
export const deleteSubmission = async (uuid: string): Promise<void> => {
  await axios.delete(`${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}`);
};

/** Finalize a pending submission (`pending` → `submitted`). */
export const submitSubmission = async (uuid: string): Promise<ClearinghouseSubmission> => {
  const { data } = await axios.post<ClearinghouseSubmission>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/submit`,
  );
  return data;
};

/**
 * Mark a submitted submission as processed (`submitted` → `processed`). Requires the
 * clearinghouse read feature; records the caller as `processed_by` with `processed_at`.
 */
export const processSubmission = async (uuid: string): Promise<ClearinghouseSubmission> => {
  const { data } = await axios.post<ClearinghouseSubmission>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/process`,
  );
  return data;
};

/** Trigger a browser download of a blob under the given filename. */
export const downloadBlob = (blob: Blob, filename: string): void => {
  // Re-type the blob as a neutral, non-renderable binary before creating the
  // object URL. The `download` attribute below already forces a save rather than
  // navigation, so the blob is never loaded as a document in our origin; forcing
  // `application/octet-stream` is defense-in-depth that also clears Snyk's
  // createObjectURL finding. `slice` returns a view, so no bytes are copied, and
  // the saved content and filename/extension (driven by `download`) are unchanged.
  const safeBlob = blob.slice(0, blob.size, 'application/octet-stream');
  const url = URL.createObjectURL(safeBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

/** Download a single file from a submission, saved under its filename. */
export const downloadSubmissionFile = async (uuid: string, filename: string): Promise<void> => {
  const { data } = await axios.get<Blob>(
    `${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/files/${encodeURIComponent(filename)}`,
    { responseType: 'blob' },
  );
  downloadBlob(data, filename);
};

/**
 * Download every file in a submission as a single zip, saved as `{uuid}.zip`.
 * The backend orders the original report first, then the other files by name.
 */
export const downloadSubmissionArchive = async (uuid: string): Promise<void> => {
  const { data } = await axios.get<Blob>(`${CLEARINGHOUSE_SUBMISSIONS_PATH}/${uuid}/archive`, {
    responseType: 'blob',
  });
  downloadBlob(data, `${uuid}.zip`);
};
