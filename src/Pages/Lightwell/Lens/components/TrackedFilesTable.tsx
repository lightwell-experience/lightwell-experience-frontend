import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Content, Flex, Stack, StackItem, Truncate } from '@patternfly/react-core';
import { Tbody, Td, Tr } from '@patternfly/react-table';
import { DataViewState } from '@patternfly/react-data-view/dist/dynamic/DataView';

import useDebounce from 'Hooks/useDebounce';
import { useLightwellNavigateTo } from 'Hooks/Lightwell/navigation/useLightwellNavigateTo';
import {
  LwDataView,
  type LwDataViewPaginationProps,
  type LwDataViewTh,
  type LwDataViewTr,
} from 'kit/components/assemblies';
import { LwButton, LwErrorState, LwLabel } from 'kit/components/primitives';
import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';
import { useCoverageReportSessionsQuery } from 'services/Lightwell/CoverageReportsQueries';

import { LIGHTWELL_LENS_USE_MOCK } from '../../constants';
import {
  getMockSessionsList,
  MOCK_COVERAGE_REPORT_SESSIONS_QUERY_KEY,
} from '../../mockCoverageAnalysis';
import RemoveTrackedFileAction from './RemoveTrackedFileAction';
import RelativeTimestamp from '../../components/RelativeTimestamp';
import {
  getCoverageImprovement,
  getCoveredPackageCount,
  getCoveredPackagePercentage,
} from '../utils/coverageImprovements';

const DEFAULT_PER_PAGE = 10;

const COLUMNS: LwDataViewTh[] = [
  { cell: 'Analysis', props: { width: 20 } },
  { cell: 'Uploaded', props: { width: 15 } },
  { cell: 'Last analyzed', props: { width: 15 } },
  { cell: 'Match', props: { width: 15 } },
  { cell: 'Packages covered', props: { width: 15 } },
  { cell: 'Exact matches', props: { width: 10 } },
  { cell: 'Partial matches', props: { width: 10 } },
];

const formatPackagesCovered = (report: CompletedCoverageReport): string =>
  report.total > 0
    ? `${getCoveredPackageCount(report).toLocaleString()} / ${report.total.toLocaleString()}`
    : '—';

const TrackedFilesTable = () => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), search.trim() ? 300 : 0);
  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const { navigateToLensReport } = useLightwellNavigateTo();

  const mockSessionsQuery = useQuery({
    queryKey: [MOCK_COVERAGE_REPORT_SESSIONS_QUERY_KEY, page, perPage, debouncedSearch],
    queryFn: () => getMockSessionsList(page, perPage, debouncedSearch),
    placeholderData: keepPreviousData,
    enabled: LIGHTWELL_LENS_USE_MOCK,
  });

  const apiSessionsQuery = useCoverageReportSessionsQuery(
    page,
    perPage,
    'active',
    debouncedSearch,
    !LIGHTWELL_LENS_USE_MOCK,
  );

  const { data, isLoading, isPlaceholderData, isError } = LIGHTWELL_LENS_USE_MOCK
    ? mockSessionsQuery
    : apiSessionsQuery;

  const sessions = data?.data ?? [];
  const count = data?.meta?.count ?? 0;

  const rows: LwDataViewTr[] = sessions.map((session) => {
    const report = session.last_report;
    const improved = getCoverageImprovement(report, session.initial_covered_count) !== null;

    return {
      id: session.uuid,
      row: [
        {
          cell: (
            <Flex
              alignItems={{ default: 'alignItemsCenter' }}
              flexWrap={{ default: 'nowrap' }}
              gap={{ default: 'gapSm' }}
            >
              <RemoveTrackedFileAction
                session={session}
                onRemoved={() => {
                  if (sessions.length === 1 && page > 1) setPage(page - 1);
                }}
              />
              <LwButton
                variant='link'
                isInline
                style={{ minWidth: 0 }}
                aria-label={`Analysis for ${session.display_name}`}
                onClick={() =>
                  navigateToLensReport(report.uuid, {
                    state: { filename: report.filename || session.display_name },
                  })
                }
              >
                <Truncate content={`Analysis for ${session.display_name}`} position='middle' />
              </LwButton>
            </Flex>
          ),
        },
        { cell: <RelativeTimestamp date={session.created_at} />, props: { modifier: 'nowrap' } },
        {
          cell: session.last_analyzed_at ? (
            <RelativeTimestamp date={session.last_analyzed_at} />
          ) : (
            '—'
          ),
          props: { modifier: 'nowrap' },
        },
        {
          cell: (
            <Flex alignItems={{ default: 'alignItemsCenter' }} gap={{ default: 'gapSm' }}>
              {getCoveredPackagePercentage(report)}%{' '}
              {improved && (
                <LwLabel status='coverageImproved' isCompact>
                  Improved
                </LwLabel>
              )}
            </Flex>
          ),
          props: { modifier: 'nowrap' },
        },
        {
          cell: formatPackagesCovered(report),
          props: { modifier: 'nowrap' },
        },
        {
          cell: report.exact_matches.toLocaleString(),
          props: { modifier: 'nowrap' },
        },
        {
          cell: (report.covered_count - report.exact_matches).toLocaleString(),
          props: { modifier: 'nowrap' },
        },
      ],
    };
  });

  const pagination: LwDataViewPaginationProps = {
    itemCount: count,
    page,
    perPage,
    onSetPage: (_event, newPage) => setPage(newPage),
    onPerPageSelect: (_event, newPerPage, newPage) => {
      setPerPage(newPerPage);
      setPage(newPage);
    },
  };

  return (
    <Stack hasGutter>
      <StackItem>
        <Content component='h3'>Tracked files</Content>
      </StackItem>
      <StackItem>
        <LwDataView
          aria-label='Tracked files table'
          ouiaId='lens-tracked-files-table'
          containerOuiaId='lens-tracked-files'
          isCardless
          isNoPlainOnGlass={false}
          columns={COLUMNS}
          rows={rows}
          search={{
            value: search,
            onChange: changeSearch,
            placeholder: 'Filter by filename',
            ariaLabel: 'Filter by filename',
          }}
          pagination={pagination}
          isLoading={isLoading}
          isPlaceholderData={isPlaceholderData}
          activeState={isError ? DataViewState.error : undefined}
          bodyStates={{
            [DataViewState.error]: (
              <Tbody>
                <Tr>
                  <Td colSpan={COLUMNS.length}>
                    <LwErrorState
                      titleText='Unable to load tracked files'
                      bodyText='There was an error retrieving data. Check your connection and try again.'
                      customFooter={<></>}
                    />
                  </Td>
                </Tr>
              </Tbody>
            ),
          }}
          emptyState={{
            hasActiveFilters: !!debouncedSearch,
            onClearFilters: () => changeSearch(''),
            titleText: 'No tracked files match the filter criteria',
            bodyText: 'Reset filters to show more results.',
            noData: {
              titleText: 'No tracked files yet',
              bodyText: 'Upload a file with tracking enabled to see its analysis here.',
            },
          }}
        />
      </StackItem>
    </Stack>
  );
};

export default TrackedFilesTable;
