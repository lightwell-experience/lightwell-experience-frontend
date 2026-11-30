import type { ComponentProps, ReactNode } from 'react';
import type {
  BeaconPackage,
  BeaconPackageIdentity,
  BeaconPackageVulnerability,
} from 'services/Lightwell/BeaconApi';

import { LwDataView, type LwDataViewManageColumn } from 'kit/components/assemblies';
import { LwButton, LwIcon, LwPopover, LwTitle, LwTooltip } from 'kit/components/primitives';
import { getLwDataViewDefaults } from 'kit/components/components.config';
import { lightwellConfig } from 'kit/lightwell.config';
import { CVE_SEVERITIES, renderCveSeverityIcon } from '../../Lens/utils/cveSeverity';
import { BEACON_WORKFLOW, type Severity, type Status } from '../types';
import { renderVulnerabilityTitle } from './vulnerabilityTableCells';
import { severityLabel, statusDetail, statusLabel, vulnerabilityStatusLabel } from '../constants';
import { formatEcosystem } from './vulnerabilityTableColumns';
import { PublishedVersions } from '../components/PublishedVersions';
import { getPipelineStepPresentation } from '../pipeline';
import { packageIdentity } from './addressedPackages';

// Sorting is off for every package column until the API can support it
// (LWLP-4495) — the vulnerabilities endpoint takes no sort parameter. No column
// sets `isSortable`, so LwDataView renders the headers unsortable.
const packageColumnDefinitions = [
  { key: 'package', cell: 'Package', props: { width: 15 as const } },
  { key: 'version', cell: 'Version' },
  { key: 'ecosystem', cell: 'Ecosystem' },
  { key: 'vulnerabilities', cell: 'Vulnerabilities' },
  { key: 'severity', cell: 'Highest severity' },
  { key: 'severityCounts', cell: 'CVEs by severity' },
  { key: 'statuses', cell: 'Statuses' },
  { key: 'publishedVersions', cell: 'Published version' },
] as const satisfies readonly Pick<LwDataViewManageColumn, 'key' | 'cell' | 'props'>[];

type PackageColumnKey = (typeof packageColumnDefinitions)[number]['key'];

export const PACKAGE_COLUMNS = packageColumnDefinitions.map((column) => ({
  ...column,
  isShown: true,
  isShownByDefault: true,
}));

export function createDefaultPackageColumns() {
  return PACKAGE_COLUMNS.map((column) => ({ ...column }));
}

const PACKAGE_STATUS_ORDER = [
  ...BEACON_WORKFLOW.statuses,
  BEACON_WORKFLOW.onHold,
  BEACON_WORKFLOW.unremediated,
];

/** The pipeline stage's icon in its stage color. Decorative — the caller names
 * the status on the element around it. */
function statusIcon(status: Status) {
  const presentation = getPipelineStepPresentation(status);
  return (
    <LwIcon
      size='sm'
      aria-hidden='true'
      style={{ color: lightwellConfig.colors.stepIcon[presentation.color] }}
    >
      {presentation.icon}
    </LwIcon>
  );
}

/** Beacon severity → the shared CVE severity icon, in its severity color. */
function severityIcon(severity: Severity) {
  const meta = CVE_SEVERITIES.find(
    ({ key }) => key === (severity === 'Minor' ? 'low' : severity.toLowerCase()),
  );
  return meta ? renderCveSeverityIcon(meta) : null;
}

/** An icon standing in for a text cell. The tooltip and the accessible name
 * carry the label, so the column can be as narrow as the glyph; `tabIndex`
 * keeps the tooltip reachable without a pointer. */
function iconCell(label: string, icon: ReactNode, className?: string) {
  return (
    <LwTooltip content={label} position='top'>
      <span className={className} aria-label={label} tabIndex={0}>
        {icon}
      </span>
    </LwTooltip>
  );
}

/**
 * Status and severity read as icons alone — in a list sorted by status, those
 * two columns would otherwise spend width on labels that repeat down the page.
 *
 * A status with a reason or duplicate tracker becomes a link-styled trigger
 * that opens the detail in a popover. That
 * keeps the column icon-narrow while still marking, at a glance, which rows
 * have something more to say. The dashed blue rule is drawn on the inner span
 * rather than the button — see `beacon-package-status-reason` for why. The
 * popover's own header names the status, so the trigger drops the tooltip
 * rather than stacking two overlays on one target.
 */
function renderDetailCell(columnKey: DetailColumnKey, v: BeaconPackageVulnerability) {
  if (columnKey === 'severity') {
    return iconCell(severityLabel(v.severity), severityIcon(v.severity));
  }
  if (columnKey === 'status') {
    const label = vulnerabilityStatusLabel(v);
    const detail = statusDetail(v);
    // Both forms wear `beacon-package-status-icon`, so the glyphs stay in one
    // column whether or not the row has a reason — the underline needs room
    // either side of the icon, and an unpadded one would sit left of the rest.
    if (!detail) {
      return iconCell(label, statusIcon(v.status), 'beacon-package-status-icon');
    }
    return (
      <LwPopover
        hasHeader={label}
        hasBody={detail}
        hasTrigger={
          <LwButton variant='link' isInline aria-label={label}>
            <span className='beacon-package-status-icon beacon-package-status-reason'>
              {statusIcon(v.status)}
            </span>
          </LwButton>
        }
      />
    );
  }
  if (columnKey === 'title') return renderVulnerabilityTitle(v);
  if (columnKey === 'publishedVersions')
    return <PublishedVersions versions={v.publishedVersions} />;
  return v[columnKey];
}

// One flat list, so every column applies to every row: `status` carries the
// resolution reason under its icon, which is what the per-status `Reason`
// column and the reason-under-title used to do, and `publishedVersions` is a
// plain column instead of a Lightwell Network extra.
const DETAIL_COLUMNS = [
  { key: 'vulnerabilityId', cell: 'Vulnerability ID' },
  { key: 'title', cell: 'Title', props: { width: 40 as const } },
  { key: 'status', cell: 'Status' },
  { key: 'severity', cell: 'Severity' },
  { key: 'cvss', cell: 'CVSS' },
  { key: 'publishedVersions', cell: 'Published versions' },
  { key: 'lastUpdated', cell: 'Last updated' },
] as const;

type DetailColumnKey = (typeof DETAIL_COLUMNS)[number]['key'];

export const PACKAGE_VULNERABILITIES_PER_PAGE = getLwDataViewDefaults().defaultPerPage ?? 10;

export function PackageDetails({
  pkg,
  vulnerabilities,
  count,
  hasPublishedVersion,
  pagination,
  isLoading,
  isPlaceholderData,
}: {
  pkg: BeaconPackageIdentity;
  vulnerabilities: BeaconPackageVulnerability[];
  count: number;
  hasPublishedVersion: boolean;
  pagination: NonNullable<ComponentProps<typeof LwDataView>['pagination']>;
  isLoading: boolean;
  isPlaceholderData: boolean;
}) {
  const columns = hasPublishedVersion
    ? DETAIL_COLUMNS
    : DETAIL_COLUMNS.filter(({ key }) => key !== 'publishedVersions');
  return (
    <>
      <LwTitle headingLevel='h3' size='lg' className='beacon-package-details-heading'>
        Vulnerabilities ({count})
      </LwTitle>
      <LwDataView
        wrapperClassName='beacon-package-status-table'
        isCardless
        isCompact
        isResident={false}
        isLoading={isLoading}
        isPlaceholderData={isPlaceholderData}
        pagination={count > PACKAGE_VULNERABILITIES_PER_PAGE ? pagination : undefined}
        showBottomPagination={false}
        aria-label={`Vulnerabilities for ${pkg.componentName} ${pkg.componentVersion}`}
        columns={[...columns]}
        rows={vulnerabilities.map((v) => ({
          id: v.uuid,
          row: columns.map((column) => ({
            cell: renderDetailCell(column.key, v),
            props: { dataLabel: column.cell, modifier: 'breakWord' as const },
          })),
        }))}
      />
    </>
  );
}

export function buildPackageRow(pkg: BeaconPackage) {
  const severity = pkg.highestSeverity;
  const highestVersion = pkg.highestPublishedVersion ? [pkg.highestPublishedVersion] : [];
  const cells = {
    package: pkg.componentName,
    version: pkg.componentVersion || '—',
    ecosystem: formatEcosystem(pkg.ecosystem),
    vulnerabilities: pkg.vulnerabilityCount,
    severity: severity ? severityLabel(severity) : '—',
    severityCounts: (
      <span key='severityCounts' className='beacon-package-counts'>
        {CVE_SEVERITIES.map((meta) => {
          const count = pkg.severityCounts[meta.key] ?? 0;
          return (
            <LwTooltip key={meta.key} content={meta.label} position='top'>
              <span
                className='beacon-package-counts__item'
                aria-label={`${meta.label}: ${count}`}
                tabIndex={0}
              >
                {renderCveSeverityIcon(meta)}
                <span>{count}</span>
              </span>
            </LwTooltip>
          );
        })}
      </span>
    ),
    statuses: (
      <span key='statuses' className='beacon-package-counts'>
        {PACKAGE_STATUS_ORDER.map((status) => {
          const count = pkg.statusCounts[status];
          if (!count) return null;
          const presentation = getPipelineStepPresentation(status);
          return (
            <LwTooltip key={status} content={statusLabel(status)} position='top'>
              <span
                className='beacon-package-counts__item'
                aria-label={`${statusLabel(status)}: ${count}`}
                tabIndex={0}
              >
                <LwIcon
                  size='sm'
                  aria-hidden='true'
                  style={{ color: lightwellConfig.colors.stepIcon[presentation.color] }}
                >
                  {presentation.icon}
                </LwIcon>
                <span>{count}</span>
              </span>
            </LwTooltip>
          );
        })}
      </span>
    ),
    publishedVersions: <PublishedVersions versions={highestVersion} />,
  } satisfies Record<PackageColumnKey, React.ReactNode>;
  return {
    id: packageIdentity(pkg),
    pkg,
    summary: cells,
    severity,
    hasPublishedVersion: highestVersion.length > 0,
  };
}
