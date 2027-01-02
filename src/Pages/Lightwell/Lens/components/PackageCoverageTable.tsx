import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LwDataView, type LwDataViewFilter } from 'kit/components/assemblies';
import { LIGHTWELL_LENS_USE_MOCK } from 'Pages/Lightwell/constants';
import {
  getMockCoveragePackagesList,
  MOCK_COVERAGE_PACKAGES_QUERY_KEY,
} from 'Pages/Lightwell/mockCoveragePackages';
import { useCoverageReportPackagesQuery } from 'services/Lightwell/CoverageReportsQueries';
import {
  cveSeverityFilterOptions,
  matchFilterOptions,
  usePackageCoverageTable,
} from '../hooks/usePackageCoverageTable';
import type { CoverageReportPackage } from 'services/Lightwell/CoverageReportsApi';
import type { EcosystemInfo } from '../utils/ecosystem';
import { getPackageCoverageColumns, toPackageCoverageItem } from '../utils/packageCoverageColumns';
import PartialMatchDrawer from './PartialMatchDrawer';

type PackageCoverageTableProps = {
  uuid: string;
  ecosystems: EcosystemInfo[];
  // Table state is lifted so the page-level export can reuse the active filters.
  table: ReturnType<typeof usePackageCoverageTable>;
  // Hide the CVE Fixes / CVSS Scores columns when the report has no CVE data.
  showCveColumns: boolean;
  // Reports the filtered total once it matches the current query, so PDF export
  // can refuse a document longer than the page limit without another request.
  onPackageCountChange?: (count: number | undefined) => void;
};

const PackageCoverageTable = ({
  uuid,
  ecosystems,
  table,
  showCveColumns,
  onPackageCountChange,
}: PackageCoverageTableProps) => {
  const useMock = LIGHTWELL_LENS_USE_MOCK;
  // Partial-match details drawer: the package whose row name was clicked.
  const [selectedPartial, setSelectedPartial] = useState<CoverageReportPackage | null>(null);

  const { filters, debouncedFilters, onFiltersChange, paginationProps, ecosystemFilterOptions } =
    table;
  const { page, perPage } = paginationProps;
  const ecosystemNames = useMemo(() => ecosystems.map(({ name }) => name), [ecosystems]);

  const mockPackagesQuery = useQuery({
    queryKey: [MOCK_COVERAGE_PACKAGES_QUERY_KEY, page, perPage, debouncedFilters, ecosystemNames],
    queryFn: () => getMockCoveragePackagesList(page, perPage, debouncedFilters, ecosystemNames),
    placeholderData: keepPreviousData,
    staleTime: 60000,
    enabled: useMock,
  });

  const apiPackagesQuery = useCoverageReportPackagesQuery(
    uuid,
    page,
    perPage,
    debouncedFilters,
    !useMock,
  );

  const {
    isLoading,
    isError,
    isPlaceholderData,
    data = { data: [], meta: { count: 0, limit: 20, offset: 0 } },
  } = useMock ? mockPackagesQuery : apiPackagesQuery;

  const {
    data: packages = [],
    meta: { count = 0 },
  } = data;

  useEffect(() => {
    if (!onPackageCountChange) {
      return;
    }
    // Placeholder rows still describe the previous filters, so the total is not
    // safe to use for the export that will apply the filters now on screen.
    if (isLoading || isError || isPlaceholderData) {
      onPackageCountChange(undefined);
      return;
    }
    onPackageCountChange(count);
  }, [onPackageCountChange, isLoading, isError, isPlaceholderData, count]);

  const columns = useMemo(() => getPackageCoverageColumns(showCveColumns), [showCveColumns]);

  const items = useMemo(() => {
    const isSupported = new Map(ecosystems.map(({ name, supported }) => [name, supported]));
    return packages.map((pkg) =>
      toPackageCoverageItem(pkg, isSupported.get(pkg.ecosystem) ?? true),
    );
  }, [packages, ecosystems]);

  const filterItems = useMemo<LwDataViewFilter[]>(
    () => [
      { id: 'match_view', type: 'checkbox', title: 'Match', options: matchFilterOptions },
      { id: 'ecosystem', type: 'checkbox', title: 'Ecosystem', options: ecosystemFilterOptions },
      ...(showCveColumns
        ? [
            {
              id: 'cve_severities',
              type: 'checkbox' as const,
              title: 'CVE severity',
              options: cveSeverityFilterOptions,
            },
          ]
        : []),
    ],
    [ecosystemFilterOptions, showCveColumns],
  );

  const filterValues = {
    match_view: filters.match_view,
    ecosystem: filters.ecosystem,
    cve_severities: filters.cve_severities,
  };

  return (
    <PartialMatchDrawer selected={selectedPartial} onClose={() => setSelectedPartial(null)}>
      <LwDataView
        aria-label='Package coverage table'
        ouiaId='lightwell-package-coverage-table'
        containerOuiaId='lightwell-package-coverage'
        columns={columns}
        items={items}
        isItemSelectable={(item) => (item.pkg as CoverageReportPackage).match_status === 'partial'}
        onItemSelect={(item) => setSelectedPartial(item.pkg as CoverageReportPackage)}
        selectedItemId={
          selectedPartial
            ? `${selectedPartial.ecosystem}-${selectedPartial.name}-${selectedPartial.version}`
            : undefined
        }
        isLoading={isLoading}
        isPlaceholderData={isPlaceholderData}
        isError={isError}
        errorState={{
          titleText: 'Unable to load packages',
          bodyText:
            'There was an error retrieving data. Check your connection and reload the page.',
        }}
        search={{
          value: filters.search ?? '',
          onChange: (search) => onFiltersChange({ search }),
          placeholder: 'Search packages...',
          ariaLabel: 'Search packages',
        }}
        filters={{ items: filterItems, values: filterValues, onChange: onFiltersChange }}
        // Server-paginated: controlled so a page change refetches.
        pagination={{ ...paginationProps, itemCount: count }}
        emptyState={{
          titleText: 'No packages match the filter criteria',
          bodyText: 'Clear all filters to show more results.',
          noData: {
            titleText: 'No packages',
            bodyText: 'No packages were found in this manifest.',
          },
        }}
      />
    </PartialMatchDrawer>
  );
};

export default PackageCoverageTable;
