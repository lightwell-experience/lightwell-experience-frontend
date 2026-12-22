import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import {
  LwButtonGroup,
  LwMetricsCard,
  LwMetricsCount,
  LwMetricsCountSlots,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlots,
  PageTitleStack,
  type LwMetricsStackSeries,
} from 'kit/components/assemblies';
// Victory-backed charts imported from unit paths (not the barrel) so victory stays
// on chart routes only — see kit/components/assemblies/index.ts.
import { LwMetricsDonutChart } from 'kit/components/assemblies/metrics/donut/metrics-donut-chart';
import { LwMetricsStackChart } from 'kit/components/assemblies/metrics/stack/metrics-stack-chart';
import {
  Alert,
  AlertActionCloseButton,
  CardBody,
  Content,
  Flex,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  PageSection,
  Title,
  Truncate,
} from '@patternfly/react-core';
import { PlusIcon } from '@patternfly/react-icons/dist/esm/icons/plus-icon';
import text from '@patternfly/react-styles/css/utilities/Text/text';
import RemoveTrackedFileAction from './components/RemoveTrackedFileAction';
import { useAppContext } from 'middleware/AppContext';
import { isFeatureOn } from 'services/Features/FeatureApi';
import PackageCoverageTable from './components/PackageCoverageTable';
import CveFixesBlock from './components/CveFixesBlock';
import ManifestFormatPopover from './components/ManifestFormatPopover';
import { fetchAllCoveragePackages } from './components/ExportMenu';
import { buildCoveragePdfPayload, COVERAGE_PDF_MAX_PACKAGES } from './pdf/coveragePdf';
import { getCoverageReportPackages } from 'services/Lightwell/CoverageReportsApi';
import { useCoverageReport } from './hooks/useCoverageReport';
import { usePackageCoverageTable } from './hooks/usePackageCoverageTable';
import Loader from 'components/Loader';
import LightwellNotFound from '../components/LightwellNotFound';
import type { EcosystemInfo } from './utils/ecosystem';
import { getTotalCveCount } from './utils/cveSeverity';
import { useLightwellRootPath } from '../../../Hooks/Lightwell/navigation/useLightwellRootPath';
import { useChrome } from '@redhat-cloud-services/frontend-components/useChrome';
import type { PDFRequestPayload } from '@redhat-cloud-services/types';
import useNotification from 'Hooks/useNotification';
import useErrorNotification from 'Hooks/useErrorNotification';
import {
  PDF_GENERATING_NOTIFICATION,
  PDF_READY_NOTIFICATION,
  exportToCsv,
  exportToJson,
  type ExportFormat,
} from '../utils/exportUtils';
import { LwAlert, LwButton, LwCard, LwMenu, LwModal, LwTitle } from 'kit/components/primitives';
import { useContainerWidth } from '../hooks/useContainerWidth';
import {
  COVERAGE_DONUT_WIDTH,
  getDonutData,
  getDonutLabel,
  getMatchedPackagePercentage,
  getMatchDonutChartHeight,
} from './charts/matchDonutModel';
import { DONUT_COLOR_SCALE, ECOSYSTEM_CHART_MIN_WIDTH } from './charts/chartTheme';
import {
  COVERAGE_DISPLAY_MATCH_LABEL,
  COVERAGE_DISPLAY_MATCH_TOOLTIP,
  COVERAGE_DISPLAY_MATCHES,
  getMatchedPackageCount,
  getReportMatchCounts,
} from './utils/matchSegments';
import { getCoverageImprovement } from './utils/coverageImprovements';
import {
  getEcosystemBarChartHeight,
  getEcosystemChartA11yTable,
  getEcosystemChartModel,
} from './charts/ecosystemBarModel';

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

const dismissalKey = (uuid: string) => `lightwell:lens:improvement-alert-dismissed:${uuid}`;

const wasDismissed = (uuid: string) => {
  try {
    return window.sessionStorage.getItem(dismissalKey(uuid)) === 'true';
  } catch {
    return false;
  }
};

const CoverageReport = () => {
  const { features } = useAppContext();
  const { reportUUID } = useParams();
  const { filename, report, isLoading, isError, error, startOver } = useCoverageReport(reportUUID);
  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbs = useMemo(
    () => [{ pathname: `${rootPath}/lens`, title: 'Lightwell Lens' }],
    [rootPath],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  const { containerRef: donutContainerRef, width: donutWidth } =
    useContainerWidth(COVERAGE_DONUT_WIDTH);
  const { containerRef: stackContainerRef, width: stackWidth } =
    useContainerWidth(ECOSYSTEM_CHART_MIN_WIDTH);

  const ecosystems: EcosystemInfo[] = useMemo(
    () =>
      report?.ecosystem_coverage_summary.map(({ ecosystem, supported }) => ({
        name: ecosystem,
        supported,
      })) ?? [],
    [report],
  );

  // Lifted so the export reuses whatever filters the table currently has applied.
  const table = usePackageCoverageTable(ecosystems);

  const [dismissed, setDismissed] = useState<string>();
  const [isExporting, setIsExporting] = useState(false);
  // Holds the report the warning was raised for, not just "is it open". The count
  // request is async, so navigating to another report mid-flight would otherwise
  // leave the old report's warning on screen wired to the new report's export.
  const [pdfLimitReportUuid, setPdfLimitReportUuid] = useState<string | null>(null);
  const { notify } = useNotification();
  const errorNotifier = useErrorNotification();
  const { requestPdf } = useChrome();

  const percentage = report ? getMatchedPackagePercentage(report) : 0;
  const matchCounts = useMemo(() => (report ? getReportMatchCounts(report) : null), [report]);
  const matched = matchCounts ? getMatchedPackageCount(matchCounts) : 0;
  const donutData = useMemo(() => (report ? getDonutData(report) : []), [report]);
  const stackModel = useMemo(() => (report ? getEcosystemChartModel(report) : null), [report]);

  const matchCountItems = useMemo(() => {
    if (!matchCounts) return [];
    return COVERAGE_DISPLAY_MATCHES.map((id) => (
      <LwMetricsCount
        key={id}
        value={matchCounts[id]}
        label={COVERAGE_DISPLAY_MATCH_LABEL[id]}
        tooltip={COVERAGE_DISPLAY_MATCH_TOOLTIP[id]}
        color={id}
      />
    ));
  }, [matchCounts]);

  const stackSeries: LwMetricsStackSeries[] = useMemo(() => {
    if (!stackModel) return [];
    return [
      { id: 'exact', label: COVERAGE_DISPLAY_MATCH_LABEL.exact, data: stackModel.exactPackages },
      { id: 'patch', label: COVERAGE_DISPLAY_MATCH_LABEL.patch, data: stackModel.patchPackages },
      { id: 'minor', label: COVERAGE_DISPLAY_MATCH_LABEL.minor, data: stackModel.minorPackages },
      { id: 'major', label: COVERAGE_DISPLAY_MATCH_LABEL.major, data: stackModel.majorPackages },
      { id: 'none', label: COVERAGE_DISPLAY_MATCH_LABEL.none, data: stackModel.unmatchedPackages },
    ];
  }, [stackModel]);

  const stackA11yTable = useMemo(() => {
    if (!stackModel) return undefined;
    const a11y = getEcosystemChartA11yTable(stackModel);
    return {
      caption: 'Package matches by ecosystem',
      columns: a11y.columns,
      rows: a11y.rows.map(({ ecosystem, values }) => ({
        rowHeader: ecosystem,
        values,
      })),
    };
  }, [stackModel]);

  if (isLoading) return <Loader />;
  if (isError) throw error;
  if (!report) return <LightwellNotFound />;

  // Drives every CVE surface (summary card, table columns, exports): when the
  // net-delta totals are all zero no package has CVE data worth showing.
  const hasCveData = getTotalCveCount(report.cve_summary) > 0;
  const skippedEntries = report.skipped_entries ?? 0;

  const improvement = getCoverageImprovement(report, report.session?.initial_covered_count);
  const uploadDate = report.session?.created_at
    ? new Date(report.session.created_at).toLocaleDateString('en-US', { dateStyle: 'long' })
    : undefined;

  const showImprovementAlert =
    improvement !== null && dismissed !== report.uuid && !wasDismissed(report.uuid);

  const dismissImprovementAlert = () => {
    setDismissed(report.uuid);
    try {
      sessionStorage.setItem(dismissalKey(report.uuid), 'true');
    } catch {
      // Storage may be blocked or full; React state still dismisses this view.
    }
  };

  const handleExport = async (format: ExportFormat, overviewOnly = false) => {
    if (isExporting) return;
    setIsExporting(true);
    // Pin the export to the report and filters it started on: both can change
    // under us while the requests below are in flight.
    const exportUuid = report.uuid;
    const exportFilters = table.debouncedFilters;
    try {
      if (format === 'pdf') {
        let packageCount: number | undefined;
        if (!overviewOnly) {
          // Count against the export's own filters, not the table's loaded page.
          const { meta } = await getCoverageReportPackages(exportUuid, 1, 1, exportFilters);
          if (meta.count > COVERAGE_PDF_MAX_PACKAGES) {
            setPdfLimitReportUuid(exportUuid);
            return;
          }
          packageCount = meta.count;
        }
        notify(PDF_GENERATING_NOTIFICATION);
        const payload = buildCoveragePdfPayload({
          uuid: exportUuid,
          filename,
          filters: exportFilters,
          includeCveData: hasCveData,
          includePackages: !overviewOnly,
          packageCount,
        }) as unknown as PDFRequestPayload;
        await requestPdf({ filename: `lightwell-match-analysis-${exportUuid}.pdf`, payload });
        notify(PDF_READY_NOTIFICATION);
        return;
      }
      const packages = await fetchAllCoveragePackages(exportUuid, exportFilters);
      const rows = hasCveData
        ? packages
        : packages.map(({ cve_count, cve_range, ...rest }) => {
            void cve_count;
            void cve_range;
            return rest;
          });
      if (format === 'csv') {
        exportToCsv(rows, `lightwell-match-analysis-${exportUuid}.csv`);
      } else {
        exportToJson(rows, `lightwell-match-analysis-${exportUuid}.json`);
      }
    } catch (err) {
      errorNotifier(
        'Error exporting report',
        'Unable to export the match analysis report',
        err,
        'coverage-export-error',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const matchAnalysisTitle = filename ? (
    <Title headingLevel='h1' ouiaId='lightwell-coverage-header'>
      Match analysis for{' '}
      <strong>
        <span
          style={{
            display: 'inline-block',
            maxWidth: '24rem',
            verticalAlign: 'bottom',
          }}
        >
          <Truncate content={filename} position='middle' />
        </span>
      </strong>
    </Title>
  ) : (
    'Match analysis'
  );

  return (
    <>
      <LwPageHeader hero bodyWidth='100%' bodyMaxWidth='100%'>
        <PageChromeSlots>
          <PageChromeSlot>
            <Flex
              gap={{ default: 'gapXl' }}
              justifyContent={{ default: 'justifyContentSpaceBetween' }}
              alignSelf={{ default: 'alignSelfStretch' }}
              style={{ width: '100%' }}
            >
              <PageTitleStack title={matchAnalysisTitle} ouiaId='lightwell-coverage-header' />
              <LwButtonGroup>
                <LwButton
                  variant='secondary'
                  icon={<PlusIcon />}
                  ouiaId='lightwell-new-analysis-button'
                  onClick={startOver}
                >
                  New analysis
                </LwButton>
                <LwMenu
                  label='Export as'
                  busyLabel='Exporting'
                  isBusy={isExporting}
                  isDisabled={!report.uuid}
                  toggleProps={{ variant: 'primary', ouiaId: 'lightwell-coverage-export-toggle' }}
                  popperProps={{ position: 'right' }}
                  items={[
                    {
                      id: 'csv',
                      children: 'CSV',
                      onSelect: () => void handleExport('csv'),
                    },
                    {
                      id: 'json',
                      children: 'JSON',
                      onSelect: () => void handleExport('json'),
                    },
                    {
                      id: 'pdf',
                      children: 'PDF',
                      onSelect: () => void handleExport('pdf'),
                    },
                  ]}
                />
                {isFeatureOn(features?.lightwelllenscoveragetracking) &&
                  report.session?.tracking_status === 'active' && (
                    <RemoveTrackedFileAction key={report.uuid} session={report.session} />
                  )}
              </LwButtonGroup>
            </Flex>
          </PageChromeSlot>
        </PageChromeSlots>

        {showImprovementAlert && (
          <PageChromeSlots>
            <PageChromeSlot>
              <LwAlert
                variant='success'
                actionClose={
                  <AlertActionCloseButton
                    aria-label='Dismiss coverage improvement alert'
                    onClose={dismissImprovementAlert}
                  />
                }
                isInline
                title={`Match coverage improved from ${improvement.initialPercentage}% to ${improvement.currentPercentage}%`}
              >
                {report.session?.initial_report_uuid && (
                  <p>
                    {improvement.gain.toLocaleString()}{' '}
                    {improvement.gain === 1 ? 'package' : 'packages'} that had no match when this
                    file was analyzed{uploadDate && ` on ${uploadDate}`}{' '}
                    {improvement.gain === 1 ? 'is' : 'are'} now in Lightwell Network.
                  </p>
                )}
              </LwAlert>
            </PageChromeSlot>
          </PageChromeSlots>
        )}

        <PageChromeSlots>
          <PageChromeSlot style={{ flex: 'none' }}>
            <LwMetricsDonutChart
              data={donutData}
              colorScale={DONUT_COLOR_SCALE}
              width={donutWidth}
              height={getMatchDonutChartHeight(donutWidth)}
              title={`${percentage}%`}
              subTitle='packages matched'
              ariaDesc='Match summary donut chart'
              getLabel={getDonutLabel}
              containerRef={donutContainerRef}
            />
          </PageChromeSlot>
          <PageChromeSlot style={{ flex: 1, alignItems: 'start' }}>
            <LwTitle headingLevel='h3' size='2xl'>
              <strong>{percentage}%</strong> of packages match the Lightwell Network catalog
            </LwTitle>
            <Content component='p' className={text.textColorSubtle}>
              Includes packages from every detected ecosystem, even those the catalog does not
              support.
            </Content>
            <Flex
              gap={{ default: 'gapXl' }}
              alignItems={{ default: 'alignItemsFlexStart' }}
              flexWrap={{ default: 'wrap' }}
              style={{ width: '100%' }}
            >
              <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
                <LwTitle headingLevel='h4'>Summary</LwTitle>
                <LwMetricsCard>
                  <LwMetricsCountSlots>{matchCountItems}</LwMetricsCountSlots>
                </LwMetricsCard>
              </Flex>
              {hasCveData ? (
                <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
                  <LwTitle headingLevel='h4'>Fixed CVEs</LwTitle>
                  <CveFixesBlock report={report} />
                </Flex>
              ) : null}
            </Flex>
          </PageChromeSlot>
        </PageChromeSlots>

        <PageChromeSlots>
          <PageChromeSlot>
            <LwTitle headingLevel='h3' size='xl'>
              Packages by ecosystem
            </LwTitle>
            <Content component='p'>
              <strong>{matched}</strong> of <strong>{report.total}</strong> packages match the
              Lightwell Network catalog.
            </Content>
          </PageChromeSlot>
        </PageChromeSlots>

        <PageChromeSlots>
          <PageChromeSlot style={{ width: '100%' }}>
            <LwMetricsStackChart
              series={stackSeries}
              width={stackWidth}
              height={getEcosystemBarChartHeight(report.ecosystem_coverage_summary.length)}
              containerRef={stackContainerRef}
              a11yTable={stackA11yTable}
            />
          </PageChromeSlot>
        </PageChromeSlots>

        {skippedEntries > 0 && (
          <PageChromeSlots>
            <PageChromeSlot>
              <Alert
                variant='warning'
                isInline
                title={`${skippedEntries} ${skippedEntries === 1 ? 'package' : 'packages'} skipped`}
              >
                <div>
                  {skippedEntries === 1
                    ? "Its entry doesn't match a supported format."
                    : "Their entries don't match a supported format."}{' '}
                  <ManifestFormatPopover label='View supported formats' />
                </div>
              </Alert>
            </PageChromeSlot>
          </PageChromeSlots>
        )}
      </LwPageHeader>

      <PageSection aria-label='Match analysis packages' hasBodyWrapper={false}>
        <LwCard>
          <CardBody>
            <PackageCoverageTable
              uuid={report.uuid}
              ecosystems={ecosystems}
              table={table}
              showCveColumns={hasCveData}
            />
          </CardBody>
        </LwCard>
      </PageSection>
      <LwModal
        variant={ModalVariant.medium}
        position='top'
        isOpen={pdfLimitReportUuid === report.uuid}
        onClose={() => setPdfLimitReportUuid(null)}
        aria-labelledby='lightwell-coverage-pdf-too-large-title'
        ouiaId='lightwell-coverage-pdf-too-large'
      >
        <ModalHeader
          title='Package list exceeds PDF export limit'
          labelId='lightwell-coverage-pdf-too-large-title'
        />
        <ModalBody>
          <Content component='p'>
            This list exceeds the {COVERAGE_PDF_MAX_PACKAGES.toLocaleString()}-package PDF limit.
            You can export the overview as a PDF, or filter the list to{' '}
            {COVERAGE_PDF_MAX_PACKAGES.toLocaleString()} packages or fewer.
          </Content>
          <Content component='p'>To export the current package list, use CSV or JSON.</Content>
        </ModalBody>
        <ModalFooter>
          <LwButton
            variant='primary'
            ouiaId='lightwell-coverage-pdf-export-overview'
            onClick={() => {
              setPdfLimitReportUuid(null);
              void handleExport('pdf', true);
            }}
          >
            Export overview PDF
          </LwButton>
          <LwButton
            variant='secondary'
            ouiaId='lightwell-coverage-pdf-export-csv'
            onClick={() => {
              setPdfLimitReportUuid(null);
              void handleExport('csv');
            }}
          >
            Export CSV
          </LwButton>
          <LwButton
            variant='secondary'
            ouiaId='lightwell-coverage-pdf-export-json'
            onClick={() => {
              setPdfLimitReportUuid(null);
              void handleExport('json');
            }}
          >
            Export JSON
          </LwButton>
          <LwButton variant='link' onClick={() => setPdfLimitReportUuid(null)}>
            Cancel
          </LwButton>
        </ModalFooter>
      </LwModal>
    </>
  );
};

export default CoverageReport;
