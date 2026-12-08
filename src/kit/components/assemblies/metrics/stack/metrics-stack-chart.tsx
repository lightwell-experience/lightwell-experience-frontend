import { Content, Flex, FlexItem } from '@patternfly/react-core';
import {
  Chart,
  ChartAxis,
  ChartBar,
  ChartLabel,
  ChartStack,
  ChartTooltip,
  type ChartBarProps,
} from '@patternfly/react-charts/victory';
import type { CSSProperties, Ref } from 'react';

import { getLwStatus, mergeClassNames } from 'kit/components/components.config';
import type { LwMetricsDatum } from '../metrics-datum';
import { formatMetricsCount, type LwMetricsUnit } from '../metrics-unit';
import './metrics-stack-chart.css';

/** One tooltip line under a bar: `Same patch: 1 (20%)`. `share` = percent, shown when given. */
export type LwMetricsStackBreakdown = LwMetricsDatum & { share?: number };

export type LwMetricsStackBarDatum = {
  x: string;
  y: number;
  fill: string;
  supported?: boolean;
  /** Sub-counts listed in this bar's tooltip, one line each. Names from the status registry. */
  breakdown?: LwMetricsStackBreakdown[];
};

export type LwMetricsStackSeries = {
  id: string;
  label: string;
  data: LwMetricsStackBarDatum[];
};

export type LwMetricsStackA11yTable = {
  caption: string;
  columns: string[];
  rows: { rowHeader: string; values: number[] }[];
};

export type LwMetricsStackLegendItem = {
  id: string;
  label: string;
  fills: string[];
};

const DEFAULT_PADDING = { bottom: 65, left: 100, right: 20, top: 10 };
const DEFAULT_DOMAIN_PADDING = { x: [15, 15] as [number, number] };
const LEGEND_SWATCH_SIZE = 12;

const BAR_STYLE: ChartBarProps['style'] = {
  data: { fill: ({ datum }) => (datum as LwMetricsStackBarDatum).fill },
  // Tooltip text: start-aligned, so breakdown lines share one left edge however long they
  // are. Set on the bar's labels (merged with the theme), not on the tooltip, so the
  // tooltip keeps the theme's font and padding.
  labels: { textAnchor: 'start' },
};

const CATEGORY_AXIS_STYLE = { tickLabels: { fontSize: 14 } };
const COUNT_AXIS_STYLE = {
  tickLabels: { fontSize: 14 },
  axisLabel: { fontSize: 14, padding: 50 },
};

const formatIntegerTicks = (tick: number): string =>
  Number.isInteger(tick) ? tick.toString() : '';

const hasBarData = (bars: LwMetricsStackBarDatum[]): boolean => bars.some(({ y }) => y > 0);

// Whole number when integral, else one decimal (20 → "20", 7.7 → "7.7").
const formatShare = (share: number): string => `${Math.round(share * 10) / 10}`;

const formatBreakdownLine = ({ status, label, value, share }: LwMetricsStackBreakdown): string =>
  `${label ?? (status != null ? (getLwStatus(status).label ?? String(status)) : '')}: ${value}${
    share != null ? ` (${formatShare(share)}%)` : ''
  }`;

/**
 * A bar's tooltip: `{kind}: {count}` (with `unit`), an unsupported note, then one line per
 * `breakdown` entry. Null for empty bars. Exported for unit testing.
 */
export const buildBarTooltipLabel = (
  kind: string,
  datum: LwMetricsStackBarDatum,
  unit?: LwMetricsUnit,
): string | null => {
  if (datum.y <= 0) return null;
  const base = `${kind}: ${formatMetricsCount(datum.y, unit)}${
    datum.supported === false ? ' (ecosystem unsupported)' : ''
  }`;
  return [base, ...(datum.breakdown ?? []).map(formatBreakdownLine)].join('\n');
};

/**
 * Tooltips open toward the chart's middle (left of bars in the right half) so they stay on
 * screen sideways, and may extend above or below the plot: a breakdown tooltip is taller
 * than a short chart, and pinning it inside pushed it off its bar and dropped the pointer.
 * Exported for unit testing.
 */
export const getBarTooltipOrientation =
  (chartWidth: number) =>
  ({ x }: { x?: number }): 'left' | 'right' =>
    (x ?? 0) > chartWidth / 2 ? 'left' : 'right';

const getBarTooltipProps = (kind: string, chartWidth: number, unit?: LwMetricsUnit) => ({
  // Victory's default label line height is 1 — loosen it for breakdown lines.
  labelComponent: (
    <ChartTooltip
      orientation={getBarTooltipOrientation(chartWidth)}
      labelComponent={<ChartLabel lineHeight={1.5} />}
    />
  ),
  labels: ({ datum }: { datum: LwMetricsStackBarDatum }) => buildBarTooltipLabel(kind, datum, unit),
});

const getLegendSwatchStyle = (fill: string): CSSProperties => ({
  display: 'block',
  width: LEGEND_SWATCH_SIZE,
  height: LEGEND_SWATCH_SIZE,
  backgroundColor: fill,
});

type ChartLegendProps = {
  items: LwMetricsStackLegendItem[];
};

const ChartLegend = ({ items }: ChartLegendProps) => (
  <Flex direction={{ default: 'column' }} gap={{ default: 'gapMd' }}>
    {items.map(({ label, fills }) => (
      <FlexItem key={label}>
        <Flex direction={{ default: 'column' }} gap={{ default: 'gapXs' }}>
          <FlexItem>
            <Content component='p'>{label}</Content>
          </FlexItem>
          <FlexItem>
            <Flex gap={{ default: 'gapXs' }}>
              {fills.map((fill, index) => (
                <FlexItem key={`${label}-${index}`}>
                  <span style={getLegendSwatchStyle(fill)} />
                </FlexItem>
              ))}
            </Flex>
          </FlexItem>
        </Flex>
      </FlexItem>
    ))}
  </Flex>
);

const ChartA11yTable = ({ caption, columns, rows }: LwMetricsStackA11yTable) => (
  <div className='pf-v6-screen-reader'>
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope='col'>Category</th>
          {columns.map((column) => (
            <th key={column} scope='col'>
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ rowHeader, values }) => (
          <tr key={rowHeader}>
            <th scope='row'>{rowHeader}</th>
            {columns.map((column, index) => (
              <td key={column}>{values[index]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export type LwMetricsStackChartProps = {
  series: LwMetricsStackSeries[];
  width: number;
  height: number;
  containerRef?: Ref<HTMLDivElement>;
  allowTooltip?: boolean;
  /** Tooltip unit for bar counts (`Exact match: 4 packages`). Omit for the bare count. */
  unit?: LwMetricsUnit;
  showLegend?: boolean;
  legendItems?: LwMetricsStackLegendItem[];
  a11yTable?: LwMetricsStackA11yTable;
  padding?: { bottom?: number; left?: number; right?: number; top?: number };
  className?: string;
};

/**
 * Kit **assembly** — PF stacked horizontal bar harness.
 * Call site owns series builders, fills, and resize measurement.
 */
export function LwMetricsStackChart({
  series,
  width,
  height,
  containerRef,
  allowTooltip = true,
  unit,
  showLegend = false,
  legendItems,
  a11yTable,
  padding = DEFAULT_PADDING,
  className,
}: LwMetricsStackChartProps) {
  const plot = (
    <div
      ref={containerRef}
      aria-hidden
      className={mergeClassNames('lw-c-metrics-stack-chart__plot', className)}
      style={{ width: '100%' }}
    >
      <Chart
        horizontal
        domainPadding={DEFAULT_DOMAIN_PADDING}
        height={height}
        width={width}
        padding={padding}
      >
        <ChartAxis style={CATEGORY_AXIS_STYLE} />
        <ChartAxis
          dependentAxis
          tickFormat={formatIntegerTicks}
          showGrid
          style={COUNT_AXIS_STYLE}
          label={showLegend ? 'Packages' : undefined}
        />
        <ChartStack>
          {series.map((layer) => (
            <ChartBar
              key={layer.id}
              data={layer.data}
              style={BAR_STYLE}
              {...(allowTooltip && hasBarData(layer.data)
                ? getBarTooltipProps(layer.label, width, unit)
                : {})}
            />
          ))}
        </ChartStack>
      </Chart>
    </div>
  );

  if (showLegend && legendItems != null) {
    return (
      <div className={mergeClassNames('lw-c-metrics-stack-chart', className)}>
        <Flex gap={{ default: 'gapLg' }} alignItems={{ default: 'alignItemsCenter' }}>
          <FlexItem flex={{ default: 'flex_1' }} style={{ minWidth: 0 }}>
            {plot}
          </FlexItem>
          <FlexItem>
            <ChartLegend items={legendItems} />
          </FlexItem>
        </Flex>
      </div>
    );
  }

  return (
    <div className={mergeClassNames('lw-c-metrics-stack-chart', className)}>
      {plot}
      {a11yTable != null ? <ChartA11yTable {...a11yTable} /> : null}
    </div>
  );
}

export default LwMetricsStackChart;
