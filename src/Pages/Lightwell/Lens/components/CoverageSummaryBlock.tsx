import { Content, Flex, FlexItem, Title } from '@patternfly/react-core';
import text from '@patternfly/react-styles/css/utilities/Text/text';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import { useMemo } from 'react';

import {
  COVERAGE_DONUT_WIDTH,
  getMatchedPackagePercentage,
  getMatchDonutChartHeight,
} from '../charts/matchDonutModel';
import type { CompletedCoverageReport } from 'services/Lightwell/CoverageReportsApi';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import {
  COVERAGE_DISPLAY_MATCH_LABEL,
  COVERAGE_DISPLAY_MATCH_TOOLTIP,
  COVERAGE_DISPLAY_MATCHES,
  getReportMatchCounts,
} from '../utils/matchSegments';
import MatchSummaryStats, { type MatchSummaryItem } from './MatchSummaryStats';
import MatchDonutChart from '../charts/MatchDonutChart';

type CoverageSummaryBlockProps = {
  report: CompletedCoverageReport;
};

const getMatchSummaryItems = (report: CompletedCoverageReport): MatchSummaryItem[] => {
  const counts = getReportMatchCounts(report);
  return COVERAGE_DISPLAY_MATCHES.map((id) => ({
    count: counts[id],
    label: COVERAGE_DISPLAY_MATCH_LABEL[id],
    tooltip: COVERAGE_DISPLAY_MATCH_TOOLTIP[id],
    color: id,
  }));
};

const CoverageSummaryBlock = ({ report }: CoverageSummaryBlockProps) => {
  const { containerRef, width: chartWidth } = useContainerWidth(COVERAGE_DONUT_WIDTH);

  const percentage = getMatchedPackagePercentage(report);
  const matchSummaryItems = useMemo(() => getMatchSummaryItems(report), [report]);

  return (
    <Flex gap={{ default: 'gapXl' }} alignItems={{ default: 'alignItemsCenter' }}>
      <FlexItem style={{ width: '100%', maxWidth: COVERAGE_DONUT_WIDTH }}>
        <MatchDonutChart
          report={report}
          containerRef={containerRef}
          width={chartWidth}
          height={getMatchDonutChartHeight(chartWidth)}
        />
      </FlexItem>
      <FlexItem flex={{ default: 'flex_1' }}>
        <Flex direction={{ default: 'column' }} gap={{ default: 'gapLg' }}>
          <FlexItem>
            <Title headingLevel='h3' size='2xl'>
              <strong>{percentage}%</strong> of packages match the Lightwell Network catalog
            </Title>
            <Content component='p' className={`${text.textColorSubtle} ${spacing.mtSm}`}>
              Includes packages from every detected ecosystem, even those the catalog does not
              support.
            </Content>
          </FlexItem>
          <FlexItem>
            <MatchSummaryStats items={matchSummaryItems} />
          </FlexItem>
        </Flex>
      </FlexItem>
    </Flex>
  );
};

export default CoverageSummaryBlock;
