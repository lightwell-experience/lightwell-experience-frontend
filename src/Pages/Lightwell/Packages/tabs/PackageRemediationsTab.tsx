import { Flex } from '@patternfly/react-core';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { LwDataView, type LwDataViewFilter, type LwDataViewItem } from 'kit/components/assemblies';
import { useAdvisoryDrawerParams } from '../hooks/useAdvisoryDrawerParams';
import type { PackageAdvisoryRemediation } from '../types';
import PackageVersionTitle from '../components/PackageVersionTitle';
import { ADVISORY_SEVERITIES } from '../utils/severity';
import { sortVersionsDesc } from '../utils/versions';
import { REMEDIATION_COLUMNS } from './packageDetailColumns';

type PackageRemediationsTabProps = {
  name: string;
  version: string;
  remediations: PackageAdvisoryRemediation[];
  isLoading: boolean;
  isPlaceholderData: boolean;
  formatCopyText: (version: string) => string;
};

type RemediationFilters = { release: string[]; severity: string[] };

const INITIAL_FILTERS: RemediationFilters = { release: [], severity: [] };

const SEVERITY_OPTIONS = ADVISORY_SEVERITIES.map((severity) => ({
  label: severity,
  value: severity,
}));

/** One CVE × fixing release as a data-view record; the release copies its coordinate. */
const toRemediationRecord = (
  row: PackageAdvisoryRemediation,
  formatCopyText: (version: string) => string,
): LwDataViewItem => ({
  id: `${row.advisoryName}-${row.lightwellRelease}`,
  advisory: row.advisoryName,
  severity: row.severity,
  release: { text: row.lightwellRelease, copy: formatCopyText(row.lightwellRelease) },
  releaseStatus: row.isLatest ? 'latest' : undefined,
});

const PackageRemediationsTab = ({
  name,
  version,
  remediations,
  isLoading,
  isPlaceholderData,
  formatCopyText,
}: PackageRemediationsTabProps) => {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<RemediationFilters>(INITIAL_FILTERS);

  const navigate = useNavigate();
  const { advisoryName, getAdvisorySearch, replaceAdvisoryLink } = useAdvisoryDrawerParams();

  const filterItems = useMemo<LwDataViewFilter[]>(
    () => [
      {
        id: 'release',
        type: 'checkbox',
        title: 'Release',
        options: sortVersionsDesc([
          ...new Set(remediations.map((row) => row.lightwellRelease)),
        ]).map((release) => ({ label: release, value: release })),
      },
      {
        id: 'severity',
        type: 'checkbox',
        title: 'Severity',
        options: SEVERITY_OPTIONS,
      },
    ],
    [remediations],
  );

  const items = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    return remediations
      .filter(
        (row) =>
          (row.advisoryName.toLowerCase().includes(searchTerm) ||
            row.lightwellRelease.toLowerCase().includes(searchTerm)) &&
          (filters.release.length === 0 || filters.release.includes(row.lightwellRelease)) &&
          (filters.severity.length === 0 || filters.severity.includes(row.severity)),
      )
      .map((row) => toRemediationRecord(row, formatCopyText));
  }, [remediations, search, filters, formatCopyText]);

  // Every row of the CVE the drawer shows reports its link as expanded.
  const isItemSelected = useCallback(
    (item: LwDataViewItem) => item.advisory === advisoryName,
    [advisoryName],
  );

  return (
    <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
      <PackageVersionTitle name={name} version={version} descriptor='Remediations' />
      <LwDataView
        aria-label={`Remediations for: ${name} ${version}`}
        ouiaId='lightwell-package-remediations-table'
        // The tab sits inside the package detail card.
        isCardless
        columns={REMEDIATION_COLUMNS}
        items={items}
        isResident
        pagination={{}}
        // Placeholder rows belong to the previously selected version, not this one, so
        // they are never shown under this version's title: load instead.
        isLoading={isLoading || isPlaceholderData}
        search={{
          value: search,
          onChange: setSearch,
          onClear: () => setSearch(''),
          placeholder: 'Search CVEs or releases',
          ariaLabel: 'Search CVEs or releases',
        }}
        filters={{
          items: filterItems,
          values: filters,
          // The complete next values (D50), so they replace the state as-is.
          onChange: (values: RemediationFilters) => setFilters(values),
        }}
        onItemSelect={(item) =>
          navigate(
            { search: getAdvisorySearch(String(item.advisory)) },
            { replace: replaceAdvisoryLink },
          )
        }
        isItemSelected={isItemSelected}
        emptyState={{
          titleText: 'No remediations match the filter criteria',
          bodyText: 'Clear all filters to show more results.',
          noData: {
            titleText: 'No remediations',
            bodyText: 'No remediations are available for this package version.',
          },
        }}
      />
    </Flex>
  );
};

export default PackageRemediationsTab;
