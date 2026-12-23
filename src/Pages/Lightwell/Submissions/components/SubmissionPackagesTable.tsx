import { useCallback, useMemo, useState } from 'react';

import {
  LwDataView,
  type LwDataViewFilter,
  type LwDataViewFilterOption,
} from 'kit/components/assemblies';
import type { ClearinghouseSubmissionPackageFilters } from 'services/Lightwell/ClearinghouseApi';
import { useSubmissionPackagesQuery } from 'services/Lightwell/ClearinghouseQueries';

import {
  SUBMISSION_PACKAGE_COLUMNS,
  toSubmissionPackageItem,
} from '../utils/submissionPackageColumns';

const DEFAULT_PER_PAGE = 10;

type Validity = 'valid' | 'invalid';

export const validityFilterOptions: LwDataViewFilterOption[] = [
  { label: 'Valid', value: 'valid' },
  { label: 'Invalid', value: 'invalid' },
];

type PackageTableFilters = {
  ecosystem: string[];
  validity: string[];
};

const initialFilters: PackageTableFilters = { ecosystem: [], validity: [] };

/** Translate the table filters into API filters: validity applies only when exactly one is picked. */
export const toApiFilters = ({
  ecosystem,
  validity,
}: PackageTableFilters): ClearinghouseSubmissionPackageFilters => {
  const filters: ClearinghouseSubmissionPackageFilters = {};
  if (ecosystem.length) filters.ecosystem = ecosystem;
  if (validity.length === 1) filters.valid_purl = (validity[0] as Validity) === 'valid';
  return filters;
};

export type SubmissionPackagesTableProps = {
  uuid: string;
  /** Ecosystems present in the submission, for the ecosystem filter. */
  ecosystems: string[];
  /** Validity filter to start with, e.g. `['invalid']` to open on the invalid packages. */
  initialValidity?: Validity[];
};

/**
 * Paginated table of the unique packages in a submission's report, with
 * ecosystem and validity filters. Invalid packageurls show the reason as a status
 * label with the backend's detail under it; ones that don't parse show the raw
 * packageurl as the package name.
 */
const SubmissionPackagesTable = ({
  uuid,
  ecosystems,
  initialValidity,
}: SubmissionPackagesTableProps) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [filters, setFilters] = useState<PackageTableFilters>(() =>
    initialValidity ? { ...initialFilters, validity: initialValidity } : initialFilters,
  );
  const apiFilters = useMemo(() => toApiFilters(filters), [filters]);

  const { data, isLoading, isPlaceholderData, isError } = useSubmissionPackagesQuery(
    uuid,
    page,
    perPage,
    apiFilters,
  );
  const count = data?.meta?.count ?? 0;

  const items = useMemo(
    () =>
      (data?.data ?? []).map((pkg, index) =>
        toSubmissionPackageItem(pkg, (page - 1) * perPage + index),
      ),
    [data, page, perPage],
  );

  const onFiltersChange = useCallback((next: PackageTableFilters) => {
    setFilters(next);
    setPage(1);
  }, []);

  const filterItems = useMemo<LwDataViewFilter[]>(
    () => [
      {
        id: 'ecosystem',
        type: 'checkbox',
        title: 'Ecosystem',
        options: ecosystems.map((name) => ({ label: name, value: name })),
      },
      {
        id: 'validity',
        type: 'checkbox',
        title: 'Status',
        options: validityFilterOptions,
      },
    ],
    [ecosystems],
  );

  return (
    <LwDataView
      aria-label='Submission packages table'
      ouiaId='submission-packages-table'
      containerOuiaId='submission-packages'
      // The drawer tab is already the container chrome.
      isCardless
      columns={SUBMISSION_PACKAGE_COLUMNS}
      items={items}
      isLoading={isLoading}
      isPlaceholderData={isPlaceholderData}
      isError={isError}
      errorState={{ titleText: 'Unable to load packages' }}
      filters={{ items: filterItems, values: filters, onChange: onFiltersChange }}
      // Server-paginated: controlled so a page change refetches.
      pagination={{
        itemCount: count,
        page,
        perPage,
        onSetPage: (_event, newPage) => setPage(newPage),
        onPerPageSelect: (_event, newPerPage, newPage) => {
          setPerPage(newPerPage);
          setPage(newPage);
        },
      }}
      emptyState={{
        titleText: 'No packages match the current filters',
        bodyText: 'Reset filters to show more results.',
        noData: { titleText: 'No packages found in this submission' },
      }}
    />
  );
};

export default SubmissionPackagesTable;
