import { useCallback, useMemo, useState } from 'react';
import { useDataViewFilters } from '@patternfly/react-data-view/dist/dynamic/Hooks';
import type { DataViewFilterOption } from '@patternfly/react-data-view/dist/dynamic/DataViewFilters';
import useDebounce from 'Hooks/useDebounce';
import { usePaginationLocalStorage } from 'Hooks/tables/usePaginationLocalStorage';
import { lightwellCoveragePkgsPerPageKey } from 'Pages/Lightwell/constants';
import type { CoverageReportPackageFilters } from 'services/Lightwell/CoverageReportsApi';
import { CVE_SEVERITIES } from '../utils/cveSeverity';
import { EcosystemInfo } from '../utils/ecosystem';
import { COVERAGE_DISPLAY_MATCH_LABEL, COVERAGE_DISPLAY_MATCHES } from '../utils/matchSegments';

export const cveSeverityFilterOptions: DataViewFilterOption[] = CVE_SEVERITIES.map(
  ({ key, label }) => ({ label, value: key }),
);

export const matchFilterOptions: DataViewFilterOption[] = COVERAGE_DISPLAY_MATCHES.map((id) => ({
  label: COVERAGE_DISPLAY_MATCH_LABEL[id],
  value: id,
}));

const initialFilters: CoverageReportPackageFilters = {
  search: '',
  match_view: [],
  ecosystem: [],
  cve_severities: [],
};

export const usePackageCoverageTable = (ecosystems: EcosystemInfo[]) => {
  const { page, perPage, onPerPageSelect, onSetPage, setPage } = usePaginationLocalStorage({
    key: lightwellCoveragePkgsPerPageKey,
  });

  const paginationProps = {
    page,
    perPage,
    onSetPage,
    onPerPageSelect,
  };

  const { filters, onSetFilters, clearAllFilters } =
    useDataViewFilters<CoverageReportPackageFilters>({
      initialFilters,
    });

  const hasActiveFilters =
    !!filters.search ||
    !!filters.match_view?.length ||
    !!filters.match_status?.length ||
    !!filters.ecosystem?.length ||
    !!filters.cve_severities?.length;

  const debouncedFilters = useDebounce(filters, hasActiveFilters ? 500 : 0);

  const isFiltered = hasActiveFilters;

  const [filtersActiveAttributeResetKey, setFiltersActiveAttributeResetKey] = useState(0);

  const clearAllFiltersAndResetPage = useCallback(() => {
    clearAllFilters();
    setFiltersActiveAttributeResetKey((current) => current + 1);
    setPage(1);
  }, [clearAllFilters, setPage]);

  const handleFilterChange = useCallback(
    (_key: string, newValues: Partial<CoverageReportPackageFilters>) => {
      onSetFilters(newValues);
      setPage(1);
    },
    [onSetFilters, setPage],
  );

  const ecosystemFilterOptions: DataViewFilterOption[] = useMemo(
    () => ecosystems.map((ecosystem) => ({ label: ecosystem.name, value: ecosystem.name })),
    [ecosystems],
  );

  return {
    filters,
    debouncedFilters,
    isFiltered,
    clearAllFiltersAndResetPage,
    filtersActiveAttributeResetKey,
    handleFilterChange,
    paginationProps,
    ecosystemFilterOptions,
  };
};
