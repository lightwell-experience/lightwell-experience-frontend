import { ChartContainer, ChartDonut, ChartLabel } from '@patternfly/react-charts/victory';
import { chart_donut_label_subtitle_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_subtitle_Fill';
import { chart_donut_label_title_Fill } from '@patternfly/react-tokens/dist/esm/chart_donut_label_title_Fill';
import { chart_global_FontSize_sm } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_sm';
import { chart_global_FontSize_xs } from '@patternfly/react-tokens/dist/esm/chart_global_FontSize_xs';
import { t_global_font_weight_heading_bold } from '@patternfly/react-tokens/dist/esm/t_global_font_weight_heading_bold';
import type { CSSProperties } from 'react';

import { getLwStatus, mergeClassNames, type LwStatusValue } from 'kit/components/components.config';
import { useLwContainerWidth } from 'kit/hooks/useLwContainerWidth';
import type { LwMetricsDatum } from '../metrics-datum';
import { formatMetricsCount, type LwMetricsUnit } from '../metrics-unit';
import './metrics-donut-chart.css';

/**
 * @deprecated Victory-shaped slice (name `x`, size `y`) painted by `colorScale` — kept for
 * Beacon until it moves to `LwMetricsDatum` (`{ status, value }`).
 */
export type LwMetricsDonutDatum = { x: string; y: number };

/** Victory's shape: name `x`, size `y`. */
type LwDonutSlice = { x: string; y: number; status?: LwStatusValue };

const toSlice = (datum: LwMetricsDatum | LwMetricsDonutDatum): LwDonutSlice => {
  if ('x' in datum) return { x: datum.x, y: datum.y };
  const { status, label, value } = datum;
  return {
    x: label ?? (status != null ? (getLwStatus(status).label ?? String(status)) : ''),
    y: value,
    status,
  };
};

/** Tooltip and legend text for every slice, with the optional `unit`. Exported for unit testing. */
export const formatSlice =
  (unit?: LwMetricsUnit) =>
  ({ datum }: { datum: { x: string; y: number } }): string =>
    `${datum.x}: ${formatMetricsCount(datum.y, unit)}`;

/** A slice's paint from its status: CSS var on screen, raw value when static (PDF). */
const paintOf = (datum: { status?: LwStatusValue }, isStatic: boolean): string => {
  const paint = datum.status != null ? getLwStatus(datum.status).paint : undefined;
  return (isStatic ? paint?.value : paint?.var) ?? 'currentColor';
};

const DEFAULT_PADDING = { bottom: 10, left: 10, right: 10, top: 10 };
// Measured donuts start at this width, and never draw wider: the host fills its container
// and the plot sits centered in it, up to this width.
const DEFAULT_WIDTH = 320;
// Width ÷ height when `height` is omitted.
const DEFAULT_ASPECT_RATIO = 320 / 280;
// PF draws a 9px band when innerRadius is omitted. This share of the outer radius is the ring.
const RING_THICKNESS_RATIO = 0.14;
// Slim band for the outermost ring when three rings are stacked, so it doesn't dominate.
const OUTER_RING_THICKNESS_RATIO = 0.08;
// Widened main ring when an outer ring sits above it; paired with OUTER_RING_THICKNESS_RATIO
// so the main ring's inner edge (and thus the inner ring) lands where the 2-ring layout had it.
const MAIN_RING_THICKNESS_RATIO_WITH_OUTER = 0.2;
// Radial gap (px) between the outer ring's inner edge and the inner ring's outer edge.
const NESTED_RING_GAP = 6;

/**
 * A ring nested inside or outside the main one. With `under`, the ring sits beneath that
 * main slice only: the kit scales the ring's slices to fill that slice's arc and pads the
 * rest of the circle with invisible, tooltip-free gaps. Without `under`, it spans the circle.
 */
export type LwMetricsDonutRing = {
  data: LwMetricsDatum[];
  /** Status (or label) of the main-ring slice this ring sits beneath. Omit to span the full circle. */
  under?: string;
  ariaDesc?: string;
  /** This ring's tooltip unit (`Critical: 23 CVEs`). Default: the chart's `unit`. */
  unit?: LwMetricsUnit;
};

type LwRingSlice = LwDonutSlice & { value: number; isGap?: boolean };

const RING_GAP_BEFORE = '__lw-ring-gap-before';
const RING_GAP_AFTER = '__lw-ring-gap-after';
const sumY = (slices: LwDonutSlice[]): number => slices.reduce((total, { y }) => total + y, 0);

/**
 * Victory series for a nested ring, or null when it has nothing to draw. Every ring uses
 * `padAngle={0}` and the main ring's order, so a ring whose total equals the main total
 * lines up slice-for-slice. Exported for unit testing.
 */
export const buildRingSeries = (
  ring: LwMetricsDonutRing | undefined,
  mainData: LwDonutSlice[],
  isStatic = false,
): { data: LwRingSlice[]; colorScale: string[] } | null => {
  if (!ring) return null;
  const ringData = ring.data.map(toSlice);
  const ringTotal = sumY(ringData);
  if (ringTotal <= 0) return null;
  const colors = ringData.map((datum) => paintOf(datum, isStatic));

  if (ring.under == null) {
    return {
      data: ringData.map((datum) => ({ ...datum, value: datum.y })),
      colorScale: colors,
    };
  }

  const index = mainData.findIndex(({ status, x }) => status === ring.under || x === ring.under);
  const span = index >= 0 ? mainData[index].y : 0;
  if (span <= 0) return null;

  return {
    data: [
      { x: RING_GAP_BEFORE, y: sumY(mainData.slice(0, index)), value: 0, isGap: true },
      ...ringData.map((datum) => ({
        x: datum.x,
        y: (datum.y / ringTotal) * span,
        value: datum.y,
      })),
      { x: RING_GAP_AFTER, y: sumY(mainData.slice(index + 1)), value: 0, isGap: true },
    ],
    colorScale: ['transparent', ...colors, 'transparent'],
  };
};

// Ring tooltips show the slice's own `y`, not the value scaled to the arc; gaps stay silent.
/** Ring tooltip: the slice's own value, not the arc-scaled one; gaps stay silent. Exported for unit testing. */
export const ringLabel =
  (unit?: LwMetricsUnit) =>
  ({ datum }: { datum: LwRingSlice }) =>
    datum.isGap ? null : formatSlice(unit)({ datum: { x: datum.x, y: datum.value } });

const getOuterRadius = (
  width: number,
  height: number,
  padding: { bottom?: number; left?: number; right?: number; top?: number },
): number =>
  Math.min(
    width - (padding.left ?? 0) - (padding.right ?? 0),
    height - (padding.top ?? 0) - (padding.bottom ?? 0),
  ) / 2;

// Radii for the ring at `index`, counting in from the outermost (0 = outermost). `ratios`
// gives each ring's band thickness (fraction of its own radius), outside-in; rings are
// separated by NESTED_RING_GAP px. Index 0 returns the full disc, so a single/outermost
// ring is unaffected.
const getBandRadii = (
  width: number,
  height: number,
  padding: { bottom?: number; left?: number; right?: number; top?: number },
  ratios: number[],
  index: number,
): { radius: number; innerRadius: number } => {
  let radius = getOuterRadius(width, height, padding);
  for (let i = 0; i < index; i += 1) {
    radius = radius * (1 - ratios[i]) - NESTED_RING_GAP;
  }
  radius = Math.max(radius, 1);
  return { radius, innerRadius: Math.max(radius * (1 - ratios[index]), 1) };
};

type LwCenterTextStyle = {
  fill: string;
  fontSize: number;
  fontWeight?: CSSProperties['fontWeight'];
};

const DEFAULT_TITLE_STYLE: LwCenterTextStyle = {
  fill: chart_donut_label_title_Fill.var,
  fontSize: chart_global_FontSize_xs.value * 3,
  fontWeight: t_global_font_weight_heading_bold.var,
};
const DEFAULT_SUBTITLE_STYLE: LwCenterTextStyle = {
  fill: chart_donut_label_subtitle_Fill.var,
  fontSize: chart_global_FontSize_sm.value,
};

// Static documents (PDF) have no PF token CSS for fills on SVG text, and the plot is small:
// resolved values and a compact title.
const STATIC_TITLE_STYLE: LwCenterTextStyle = {
  fill: chart_donut_label_title_Fill.value,
  fontSize: 20,
  fontWeight: Number(t_global_font_weight_heading_bold.value),
};
const STATIC_SUBTITLE_STYLE: LwCenterTextStyle = {
  fill: chart_donut_label_subtitle_Fill.value,
  fontSize: 10,
};

// Center text metrics, as a share of font size. Glyph widths are estimates (SVG text can't
// be measured before it renders): bold title digits run wider than the regular subtitle.
const CAP_HEIGHT = 0.71;
const TITLE_CHAR_WIDTH = 0.6;
const SUBTITLE_CHAR_WIDTH = 0.55;
// Space between the title baseline and the subtitle's cap line.
const CENTER_TEXT_GAP = 0.5;
// Share of the hole's chord the text may use, leaving a margin to the ring.
const HOLE_FILL = 0.9;

export type LwCenterText = {
  titleSize: number;
  subTitleSize: number;
  /** Offset of each line's cap-height middle from the hole's center (px). */
  titleDy: number;
  subTitleDy: number;
};

/**
 * Sizes and places the title and subtitle in a hole of `holeRadius`: both shrink by one
 * factor until the block fits inside the circle, never above the base sizes, and the block
 * (title cap line to subtitle baseline) is centered vertically. Exported for unit testing.
 */
export const fitCenterText = (
  holeRadius: number,
  title: string,
  subTitle: string | undefined,
  baseTitleSize: number,
  baseSubTitleSize: number,
): LwCenterText => {
  const hasSubTitle = Boolean(subTitle);
  const titleCap = CAP_HEIGHT * baseTitleSize;
  const subTitleCap = hasSubTitle ? CAP_HEIGHT * baseSubTitleSize : 0;
  const gap = hasSubTitle ? CENTER_TEXT_GAP * baseSubTitleSize : 0;
  const blockHeight = titleCap + gap + subTitleCap;
  const lineWidth = Math.max(
    title.length * TITLE_CHAR_WIDTH * baseTitleSize,
    (subTitle?.length ?? 0) * SUBTITLE_CHAR_WIDTH * baseSubTitleSize,
  );
  // Every line must fit the chord at the block's edge (blockHeight / 2 from center):
  // (s·w)² ≤ (2·k)²·(r² − (s·h / 2)²)  →  s = 2kr / √(w² + k²h²).
  const scale = Math.min(
    1,
    (2 * HOLE_FILL * holeRadius) / Math.sqrt(lineWidth ** 2 + (HOLE_FILL * blockHeight) ** 2),
  );
  return {
    titleSize: baseTitleSize * scale,
    subTitleSize: baseSubTitleSize * scale,
    titleDy: (titleCap / 2 - blockHeight / 2) * scale,
    subTitleDy: (blockHeight / 2 - subTitleCap / 2) * scale,
  };
};

const noLabel = () => '';

/**
 * Where the HTML legend sits. `right` and `bottom` are fixed. `responsive` is beside the
 * ring while there is room and wraps under it when there is not. See the unit ROADMAP
 * § Legend.
 */
export type LwMetricsDonutLegendPosition = 'right' | 'bottom' | 'responsive';

export type LwMetricsDonutChartProps = {
  /** `{ status, value }` slices. `{ x, y }` + `colorScale` is the deprecated Beacon form. */
  data: LwMetricsDatum[] | LwMetricsDonutDatum[];
  /** Fixed width. Omit and the kit measures its host and fills it. */
  width?: number;
  /** Fixed height. Default `width / aspectRatio`. */
  height?: number;
  /** Width ÷ height when `height` is omitted. Default 8/7. */
  aspectRatio?: number;
  /**
   * Static document (PDF / print): no tooltips or slice labels, no measuring, fixed plot
   * box, compact title and slice paint resolved to raw values.
   */
  isStatic?: boolean;
  title: string;
  subTitle?: string;
  ariaDesc?: string;
  /** Tooltip and legend unit (`Exact match: 60 packages`, `No match: 1 package`). */
  unit?: LwMetricsUnit;
  allowTooltip?: boolean;
  /** @deprecated Slice paint by index — for `{ x, y }` data (Beacon). Status data paints itself. */
  colorScale?: string[];
  /** @deprecated Tooltip text — for `{ x, y }` data (Beacon). Default `${x}: ${y}`. */
  getLabel?: (args: { datum: LwMetricsDonutDatum }) => string;
  /** Render an HTML legend built from `data` (`${x}: ${y}` rows + status paint, same text as the tooltips). */
  showLegend?: boolean;
  legendPosition?: LwMetricsDonutLegendPosition;
  /** Accessible name of the legend list. Defaults to `${ariaDesc} legend`, so it never repeats the chart's description. */
  legendAriaLabel?: string;
  /** Optional ring inside the main one. Hosts the center title when present. */
  innerRing?: LwMetricsDonutRing;
  /** Optional slim ring outside the main one. */
  outerRing?: LwMetricsDonutRing;
  padding?: { bottom?: number; left?: number; right?: number; top?: number };
  className?: string;
};

/**
 * Kit **assembly** — PF `ChartDonut` harness for match / utilization metrics.
 * Call site passes `{ status, value }` data; the kit names, paints, labels, and measures. Up to three concentric rings
 * share one center/SVG (outside-in: `outerRing`, `data`, `innerRing`); the center
 * title/subtitle live on the innermost ring. A ring with `under` is aligned beneath that
 * main slice by the kit — call sites pass only the real slices.
 */
export function LwMetricsDonutChart({
  data: rawData,
  width: fixedWidth,
  height: fixedHeight,
  aspectRatio = DEFAULT_ASPECT_RATIO,
  isStatic = false,
  title,
  subTitle,
  ariaDesc = 'Donut chart',
  unit,
  allowTooltip: allowTooltipProp = true,
  colorScale: colorScaleProp,
  getLabel,
  showLegend = false,
  legendPosition = 'right',
  legendAriaLabel,
  innerRing,
  outerRing,
  padding = DEFAULT_PADDING,
  className,
}: LwMetricsDonutChartProps) {
  const data = (rawData as (LwMetricsDatum | LwMetricsDonutDatum)[]).map(toSlice);
  const isMeasured = fixedWidth == null && !isStatic;
  const measured = useLwContainerWidth(DEFAULT_WIDTH);
  // Measured without a legend: the host stretches to its container (CSS `lw-m-fluid`),
  // so it never sizes to the plot it measures.
  const isFluid = isMeasured && !showLegend;
  const width =
    fixedWidth ??
    (isMeasured
      ? isFluid
        ? Math.min(measured.width, DEFAULT_WIDTH)
        : measured.width
      : DEFAULT_WIDTH);
  const height = fixedHeight ?? Math.round(width / aspectRatio);
  const allowTooltip = allowTooltipProp && !isStatic;
  // Victory prints slice text when tooltips are off and `labels` is unset.
  const ringLabels = (ring?: LwMetricsDonutRing) =>
    allowTooltip ? ringLabel(ring?.unit ?? unit) : noLabel;
  // PF's responsive container has no intrinsic width, so a flex row (legend) or a static
  // document would collapse the ring. Give the plot its own box there.
  const hasFixedPlot = showLegend || isStatic;
  // Fluid plots keep PF's responsive SVG (no min-content width, so wrapping rows can
  // shrink) capped at the drawn width.
  const plotClassName = hasFixedPlot || isFluid ? 'lw-c-metrics-donut-chart__plot' : undefined;
  const plotStyle = hasFixedPlot ? { width, height } : isFluid ? { maxWidth: width } : undefined;

  const colorScale = data.map((datum, index) =>
    colorScaleProp?.length
      ? colorScaleProp[index % colorScaleProp.length]
      : paintOf(datum, isStatic),
  );
  const formatMainSlice = formatSlice(unit);
  const sliceLabel = (getLabel as typeof formatMainSlice | undefined) ?? formatMainSlice;
  const innerSeries = buildRingSeries(innerRing, data, isStatic);
  const outerSeries = buildRingSeries(outerRing, data, isStatic);
  const hasInnerRing = innerSeries != null;
  const hasOuterRing = outerSeries != null;
  const nested = hasInnerRing || hasOuterRing;

  // Outside-in band thicknesses for the rings actually present: a slim outer ring and a
  // widened main ring when an outer ring is stacked, so the inner ring keeps its 2-ring position.
  const ringRatios = [
    ...(hasOuterRing ? [OUTER_RING_THICKNESS_RATIO] : []),
    hasOuterRing ? MAIN_RING_THICKNESS_RATIO_WITH_OUTER : RING_THICKNESS_RATIO,
    ...(hasInnerRing ? [RING_THICKNESS_RATIO] : []),
  ];
  const matchIndex = hasOuterRing ? 1 : 0;
  const matchRadii = getBandRadii(width, height, padding, ringRatios, matchIndex);
  const innerRadii = hasInnerRing
    ? getBandRadii(width, height, padding, ringRatios, matchIndex + 1)
    : null;

  // Title and subtitle are two labels the kit places itself: fitted to the innermost hole
  // and centered as a block (PF's shared label sits high once the sizes change).
  const titleStyle = isStatic ? STATIC_TITLE_STYLE : DEFAULT_TITLE_STYLE;
  const subTitleStyle = isStatic ? STATIC_SUBTITLE_STYLE : DEFAULT_SUBTITLE_STYLE;
  const centerText = fitCenterText(
    (innerRadii ?? matchRadii).innerRadius,
    title,
    subTitle,
    titleStyle.fontSize,
    subTitleStyle.fontSize,
  );
  const centerY = (padding.top ?? 0) + (height - (padding.top ?? 0) - (padding.bottom ?? 0)) / 2;
  const titleComponent = (
    <ChartLabel
      capHeight={CAP_HEIGHT}
      y={centerY + centerText.titleDy}
      style={{ ...titleStyle, fontSize: centerText.titleSize }}
    />
  );
  const subTitleComponent = (
    <ChartLabel
      capHeight={CAP_HEIGHT}
      y={centerY + centerText.subTitleDy}
      style={{ ...subTitleStyle, fontSize: centerText.subTitleSize }}
    />
  );

  const matchDonut = (
    <ChartDonut
      key='match'
      ariaDesc={ariaDesc}
      constrainToVisibleArea
      containerComponent={
        plotClassName ? <ChartContainer className={plotClassName} style={plotStyle} /> : undefined
      }
      standalone={!nested}
      data={data}
      colorScale={colorScale}
      allowTooltip={allowTooltip}
      labels={allowTooltip ? sliceLabel : noLabel}
      padAngle={0}
      // Center labels move to the inner ring when one is present.
      title={hasInnerRing ? undefined : title}
      subTitle={hasInnerRing ? undefined : subTitle}
      titleComponent={titleComponent}
      subTitleComponent={subTitleComponent}
      width={width}
      height={height}
      padding={padding}
      radius={matchRadii.radius}
      innerRadius={matchRadii.innerRadius}
    />
  );

  let chart = matchDonut;

  if (nested) {
    const outerRadii = getBandRadii(width, height, padding, ringRatios, 0);

    // Outside-in: outer ring, main ring, inner ring.
    const rings = [
      outerRing && outerSeries ? (
        <ChartDonut
          key='outer'
          ariaDesc={outerRing.ariaDesc ?? 'Nested donut chart'}
          constrainToVisibleArea
          standalone={false}
          data={outerSeries.data}
          colorScale={outerSeries.colorScale}
          allowTooltip={allowTooltip}
          labels={ringLabels(outerRing)}
          padAngle={0}
          width={width}
          height={height}
          padding={padding}
          radius={outerRadii.radius}
          innerRadius={outerRadii.innerRadius}
        />
      ) : null,
      matchDonut,
      innerRing && innerSeries && innerRadii ? (
        <ChartDonut
          key='inner'
          ariaDesc={innerRing.ariaDesc ?? 'Nested donut chart'}
          constrainToVisibleArea
          standalone={false}
          data={innerSeries.data}
          colorScale={innerSeries.colorScale}
          allowTooltip={allowTooltip}
          labels={ringLabels(innerRing)}
          padAngle={0}
          title={title}
          subTitle={subTitle}
          titleComponent={titleComponent}
          subTitleComponent={subTitleComponent}
          width={width}
          height={height}
          padding={padding}
          radius={innerRadii.radius}
          innerRadius={innerRadii.innerRadius}
        />
      ) : null,
    ].filter((ring): ring is JSX.Element => ring !== null);

    chart = (
      <ChartContainer width={width} height={height} className={plotClassName} style={plotStyle}>
        {rings}
      </ChartContainer>
    );
  }

  return (
    <div
      ref={isMeasured ? measured.containerRef : undefined}
      className={mergeClassNames(
        'lw-c-metrics-donut-chart',
        isFluid ? 'lw-m-fluid' : undefined,
        showLegend ? `lw-m-legend lw-m-legend-${legendPosition}` : undefined,
        className,
      )}
    >
      {chart}
      {showLegend ? (
        // role='list': Safari / VoiceOver drop list semantics when `list-style: none`.
        <ul
          className='lw-c-metrics-donut-chart__legend'
          role='list'
          aria-label={legendAriaLabel ?? `${ariaDesc} legend`}
        >
          {data.map((datum, index) => (
            <li
              key={datum.x}
              className='lw-c-metrics-donut-chart__legend-item'
              style={
                {
                  '--lw-metrics-donut-swatch': colorScale[index],
                } as CSSProperties
              }
            >
              {formatMainSlice({ datum })}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default LwMetricsDonutChart;
