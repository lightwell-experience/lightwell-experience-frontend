import type { LwDataViewColumn } from 'kit/components/assemblies';

/**
 * Versions tab (D31). `version` links to that version, except on the version the page
 * shows, which reads as plain text with a Selected label (`status`). `date` is the
 * release date, formatted by the record.
 */
export const VERSION_COLUMNS: LwDataViewColumn[] = [
  { key: 'version', header: 'Version', cell: { type: 'link', status: 'selection' } },
  { key: 'date', header: 'Date' },
];

/**
 * Releases tab (D31). `release` is a one-entry `list` cell, so the release renders as a
 * copy label (D45 copy entry); the newest release carries a Latest label (`status`).
 */
export const RELEASE_COLUMNS: LwDataViewColumn[] = [
  { key: 'release', header: 'Release', cell: { type: 'list', status: 'releaseStatus' } },
  { key: 'date', header: 'Date released' },
];

/**
 * Remediations tab (D31). The CVE id opens the advisory drawer (`opens: 'drawer'`) and
 * carries its severity as a status label; the release that fixes it is a one-entry
 * `list` cell (copy label), with a Latest label on the package's latest release.
 */
export const REMEDIATION_COLUMNS: LwDataViewColumn[] = [
  {
    key: 'advisory',
    header: 'Name',
    cell: { type: 'link', opens: 'drawer', label: 'advisory', status: 'severity' },
  },
  { key: 'release', header: 'Available in', cell: { type: 'list', status: 'releaseStatus' } },
];
