import type { LwDataViewColumn, LwDataViewItem } from 'kit/components/assemblies';
import type { CoverageReportPackage } from 'services/Lightwell/CoverageReportsApi';
import { formatCvssRange } from './cveSeverity';
import { COVERAGE_DISPLAY_MATCH_STATUS, getCoverageDisplayMatch } from './matchSegments';

const BASE_COLUMNS: LwDataViewColumn[] = [
  // A partial match opens its version comparison in the drawer.
  {
    key: 'name',
    header: 'Package',
    cell: { type: 'link', opens: 'drawer', label: 'name' },
    props: { width: 20 },
  },
  { key: 'version', header: 'Version', props: { width: 15 } },
  // Registered column (D40); an unsupported ecosystem carries the "Unsupported" status label.
  { use: 'ecosystem', cell: { status: 'support' }, props: { width: 20 } },
  { key: 'match', header: 'Match', cell: { type: 'statusLabel' }, props: { width: 15 } },
];

// Appended only when the report has CVE data.
const CVE_COLUMNS: LwDataViewColumn[] = [
  {
    key: 'cveFixes',
    header: 'CVE Fixes (net delta)',
    cell: { type: 'statusCounts' },
    props: { width: 15 },
  },
  { key: 'cvss', header: 'CVSS Scores', props: { width: 15 } },
];

const WITH_CVE_COLUMNS = [...BASE_COLUMNS, ...CVE_COLUMNS];

/** The catalog for a report: the CVE columns only when it has CVE data. Stable per flag. */
export const getPackageCoverageColumns = (showCveColumns: boolean): LwDataViewColumn[] =>
  showCveColumns ? WITH_CVE_COLUMNS : BASE_COLUMNS;

/** A package as an `LwDataView` record. */
export function toPackageCoverageItem(
  pkg: CoverageReportPackage,
  isEcosystemSupported: boolean,
): LwDataViewItem & { pkg: CoverageReportPackage } {
  return {
    id: `${pkg.ecosystem}-${pkg.name}-${pkg.version}`,
    pkg,
    name: pkg.name,
    version: pkg.version,
    ecosystem: pkg.ecosystem,
    support: isEcosystemSupported ? undefined : 'unsupported',
    match: COVERAGE_DISPLAY_MATCH_STATUS[getCoverageDisplayMatch(pkg)],
    // Severity keys are kit statuses; zero counts are dropped by the cell.
    cveFixes: pkg.cve_count,
    cvss: pkg.cve_range ? formatCvssRange(pkg.cve_range) : undefined,
  };
}
