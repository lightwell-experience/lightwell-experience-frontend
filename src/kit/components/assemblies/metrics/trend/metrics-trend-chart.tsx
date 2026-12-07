import {
  Chart,
  ChartAxis,
  ChartBar,
  ChartStack,
  ChartTooltip,
} from '@patternfly/react-charts/victory';
import { useState, type Ref } from 'react';

import { mergeClassNames } from 'kit/components/components.config';

export type LwMetricsTrendSeries = {
  id: string;
  label: string;
  /** One value per `categories` entry, same order. */
  data: number[];
  fill: string;
};

export type LwMetricsTrendA11yTable = {
  caption: string;
};

export type LwMetricsTrendChartProps = {
  /** X labels (e.g. months), oldest first. */
  categories: string[];
  /** One series (single bars) or more (stacked in order; the first is the bottom layer). */
  series: LwMetricsTrendSeries[];
  /** Measured by the call site (PF Resize Observer). */
  width: number;
  /** Plot height; the unit adds the extra rows a wrapped legend needs. */
  height: number;
  a11yTable: LwMetricsTrendA11yTable;
  allowTooltip?: boolean;
  containerRef?: Ref<HTMLDivElement>;
  className?: string;
};

const PADDING = { top: 10, left: 50, right: 20, bottom: 50 };
// Room under the axis for one legend row; wrapped rows arrive as `extraHeight`.
const LEGEND_PADDING_BOTTOM = 35;
const DOMAIN_PADDING = { x: [30, 25] as [number, number] };

const formatIntegerTicks = (tick: number): string =>
  Number.isInteger(tick) ? tick.toString() : '';

/**
 * Kit **assembly** — PF monthly bar trend harness (one series, or several stacked).
 * Call site owns data, the category window, copy (title / help popover), fills,
 * and width measurement.
 */
export function LwMetricsTrendChart({
  categories,
  series,
  width,
  height,
  a11yTable,
  allowTooltip = true,
  containerRef,
  className,
}: LwMetricsTrendChartProps) {
  const [extraLegendHeight, setExtraLegendHeight] = useState(0);
  const hasLegend = series.length > 1;
  const bottom = PADDING.bottom + (hasLegend ? LEGEND_PADDING_BOTTOM : 0);
  const chartHeight = height + (hasLegend ? extraLegendHeight : 0);

  const handleLegendAllowWrap = (nextExtraHeight: number) => {
    if (nextExtraHeight !== extraLegendHeight) setExtraLegendHeight(nextExtraHeight);
  };

  return (
    <div ref={containerRef} className={mergeClassNames('lw-c-metrics-trend-chart', className)}>
      <div className='lw-c-metrics-trend-chart__plot' aria-hidden>
        <Chart
          width={width}
          height={chartHeight}
          padding={{ ...PADDING, bottom }}
          domainPadding={DOMAIN_PADDING}
          {...(hasLegend
            ? {
                legendData: series.map(({ label, fill }) => ({ name: label, symbol: { fill } })),
                legendPosition: 'bottom' as const,
                legendAllowWrap: handleLegendAllowWrap,
              }
            : {})}
        >
          <ChartAxis fixLabelOverlap />
          <ChartAxis dependentAxis showGrid tickFormat={formatIntegerTicks} />
          <ChartStack>
            {series.map((layer) => (
              <ChartBar
                key={layer.id}
                data={categories.map((x, i) => ({ x, y: layer.data[i] }))}
                style={{ data: { fill: layer.fill } }}
                {...(allowTooltip
                  ? {
                      labels: ({ datum }: { datum: { x: string; y: number } }) =>
                        `${layer.label}: ${datum.y}`,
                      labelComponent: <ChartTooltip constrainToVisibleArea />,
                    }
                  : {})}
              />
            ))}
          </ChartStack>
        </Chart>
      </div>
      <div className='pf-v6-screen-reader'>
        <table>
          <caption>{a11yTable.caption}</caption>
          <thead>
            <tr>
              <th scope='col'>Period</th>
              {series.map((layer) => (
                <th key={layer.id} scope='col'>
                  {layer.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map((category, i) => (
              <tr key={category}>
                <th scope='row'>{category}</th>
                {series.map((layer) => (
                  <td key={layer.id}>{layer.data[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default LwMetricsTrendChart;
