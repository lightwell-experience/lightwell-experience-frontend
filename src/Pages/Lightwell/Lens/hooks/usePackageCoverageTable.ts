import { useCallback, useMemo, useState } from 'react';
import type { LwDataViewFilterOption } from 'kit/components/assemblies';
import useDebounce from 'Hooks/useDebounce';
import { usePaginationLocalStorage } from 'Hooks/tables/usePaginationLocalStorage';
import { lightwellCoveragePkgsPerPageKey } from 'Pages/Lightwell/constants';
import type { CoverageReportPackageFilters } from 'services/Lightwell/CoverageReportsApi';
import { CVE_SEVERITIES } from '../utils/cveSeverity';
import { EcosystemInfo } from '../utils/ecosystem';
import { COVERAGE_DISPLAY_MATCH_LABEL, COVERAGE_DISPLAY_MATCHES } from '../utils/matchSegments';

export const cveSeverityFilterOptions: LwDataViewFilterOption[] = CVE_SEVERITIES.map(
  ({ key, label }) => ({ label, value: key }),
);

export const matchFilterOptions: LwDataViewFilterOption[] = COVERAGE_DISPLAY_MATCHES.map((id) => ({
  label: COVERAGE_DISPLAY_MATCH_LABEL[id],
  value: id,
}));

const initialFilters: CoverageReportPackageFilters = {
  search: '',
  match_view: [],
  ecosystem: [],
  cve_severities: [],
};

/**
 * Coverage table state, lifted so the page-level export reuses the applied filters.
 * The table renders the search box and filter panel (`LwDataView` `search` / `filters`);
 * this owns their values,
 * the debounced copy the queries use, and the page reset a filter change brings.
 */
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

  const [filters, setFilters] = useState<CoverageReportPackageFilters>(initialFilters);

  const hasActiveFilters =
    !!filters.search ||
    !!filters.match_view?.length ||
    !!filters.match_status?.length ||
    !!filters.ecosystem?.length ||
    !!filters.cve_severities?.length;

  const debouncedFilters = useDebounce(filters, hasActiveFilters ? 500 : 0);

  // Merges: the search box and the filter panel each report only their own part,
  // and a reset reports both in turn.
  const onFiltersChange = useCallback(
    (changed: Partial<CoverageReportPackageFilters>) => {
      setFilters((current) => ({ ...current, ...changed }));
      setPage(1);
    },
    [setPage],
  );

  const ecosystemFilterOptions: LwDataViewFilterOption[] = useMemo(
    () => ecosystems.map((ecosystem) => ({ label: ecosystem.name, value: ecosystem.name })),
    [ecosystems],
  );

  return {
    filters,
    debouncedFilters,
    onFiltersChange,
    paginationProps,
    ecosystemFilterOptions,
  };
};
