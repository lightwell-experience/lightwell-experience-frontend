import type { LwDataViewColumn, LwDataViewItem } from 'kit/components/assemblies';
import type { ClearinghouseSubmissionPackage } from 'services/Lightwell/ClearinghouseApi';

/**
 * Submission packages column catalog (D31). Ecosystem is the registered column (D40).
 * Status is a registry status (`valid`, or the invalid reason: `notAPurl`,
 * `missingVersion`); the backend's explanation is its secondary line.
 */
export const SUBMISSION_PACKAGE_COLUMNS: LwDataViewColumn[] = [
  { key: 'name', header: 'Package', props: { width: 40 } },
  { key: 'version', header: 'Version', props: { width: 20 } },
  { use: 'ecosystem', props: { width: 20 } },
  {
    key: 'status',
    header: 'Status',
    cell: { type: 'statusLabel', detail: 'statusDetail' },
    props: { width: 20 },
  },
];

/**
 * A submission package as an `LwDataView` record. A packageurl that doesn't parse has no
 * name, so the raw packageurl stands in for it. `index` is the row's position in the
 * whole result (the same packageurl can repeat across ecosystems).
 */
export const toSubmissionPackageItem = (
  pkg: ClearinghouseSubmissionPackage,
  index: number,
): LwDataViewItem => ({
  id: `${index}-${pkg.packageurl}`,
  name: pkg.name || pkg.packageurl,
  version: pkg.version,
  ecosystem: pkg.ecosystem,
  status: pkg.valid_purl ? 'valid' : (pkg.invalid_reason ?? 'invalid'),
  statusDetail: pkg.valid_purl ? undefined : pkg.invalid_detail,
});
