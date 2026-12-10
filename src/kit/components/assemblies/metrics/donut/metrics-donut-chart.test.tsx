import { render, screen, within } from '@testing-library/react';

import { getLwStatus, type LwStatus } from 'kit/components/components.config';
import {
  buildRingSeries,
  fitCenterText,
  formatSlice,
  LwMetricsDonutChart,
  ringLabel,
} from './metrics-donut-chart';

const OUTER_DATA = [
  { status: 'exact', value: 60 },
  { status: 'partial', value: 15 },
  { status: 'none', value: 25 },
];
// The main ring as `buildRingSeries` receives it (label → x, value → y).
const MAIN_SLICES = OUTER_DATA.map(({ status, value }) => ({ x: status, y: value, status }));
const paint = (status: LwStatus) => getLwStatus(status).paint?.var;

it('renders the donut host with title and kit class', () => {
  const { container } = render(
    <LwMetricsDonutChart
      data={OUTER_DATA}
      width={320}
      height={280}
      title='75%'
      subTitle='packages matched'
      ariaDesc='Match summary donut chart'
    />,
  );

  expect(container.querySelector('.lw-c-metrics-donut-chart')).toBeTruthy();
  expect(screen.getByText('75%')).toBeInTheDocument();
});

describe('sizing', () => {
  const svgSize = (container: HTMLElement) => {
    const svg = container.querySelector('svg');
    return { width: svg?.getAttribute('width'), height: svg?.getAttribute('height') };
  };

  it('derives height from width and the default aspect ratio', () => {
    const { container } = render(
      <LwMetricsDonutChart data={OUTER_DATA} width={160} title='75%' isStatic />,
    );
    expect(svgSize(container)).toEqual({ width: '160', height: '140' });
  });

  const renderMeasured = (hostWidth: number) => {
    const clientWidth = jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(hostWidth);
    const result = render(<LwMetricsDonutChart data={OUTER_DATA} title='75%' />);
    clientWidth.mockRestore();
    return result;
  };

  it('measures its host when width is omitted, and fills it', () => {
    const { container } = renderMeasured(240);
    const plot = container.querySelector('.lw-c-metrics-donut-chart svg');
    // PF's responsive container scales the SVG through its viewBox.
    expect(plot?.getAttribute('viewBox')).toBe('0 0 240 210');
    expect(container.querySelector('.lw-c-metrics-donut-chart')).toHaveClass('lw-m-fluid');
  });

  it('draws no wider than 320px in a wider host', () => {
    const { container } = renderMeasured(400);
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 320 280');
    expect(
      container.querySelector<HTMLElement>('.lw-c-metrics-donut-chart__plot')?.style.maxWidth,
    ).toBe('320px');
  });
});

describe('isStatic', () => {
  it('turns tooltips off and gives the plot a fixed box', () => {
    const { container } = render(
      <LwMetricsDonutChart data={OUTER_DATA} width={180} title='75%' isStatic />,
    );
    const plot = container.querySelector<HTMLElement>('.lw-c-metrics-donut-chart__plot');
    expect(plot?.style.width).toBe('180px');
    expect(screen.queryByText(`${getLwStatus('exact').label}: 60`)).not.toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });
});

describe('legend', () => {
  const data = [
    { status: 'exact', label: 'Exact match', value: 3 },
    { status: 'partial', label: 'Partial match', value: 7 },
    { status: 'none', label: 'No match', value: 13 },
  ];
  const baseProps = {
    data,
    width: 220,
    height: 220,
    title: '23',
    subTitle: 'Total',
    ariaDesc: 'Status donut',
  };

  it('does not render a legend by default', () => {
    const { container } = render(<LwMetricsDonutChart {...baseProps} />);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(container.querySelector('.lw-m-legend')).toBeNull();
  });

  it('renders one row per slice as "label: count"', () => {
    render(<LwMetricsDonutChart {...baseProps} showLegend />);

    const rows = within(screen.getByRole('list', { name: 'Status donut legend' })).getAllByRole(
      'listitem',
    );
    expect(rows.map((row) => row.textContent)).toEqual([
      'Exact match: 3',
      'Partial match: 7',
      'No match: 13',
    ]);
  });

  it('keeps list semantics explicit and names the list apart from the chart description', () => {
    render(<LwMetricsDonutChart {...baseProps} showLegend />);

    const legend = screen.getByRole('list', { name: 'Status donut legend' });
    expect(legend).toHaveAttribute('role', 'list');
  });

  it('paints each swatch from its status', () => {
    render(<LwMetricsDonutChart {...baseProps} showLegend />);

    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows.map((row) => row.style.getPropertyValue('--lw-metrics-donut-swatch'))).toEqual([
      paint('exact'),
      paint('partial'),
      paint('none'),
    ]);
  });

  it('paints deprecated { x, y } slices from colorScale', () => {
    render(
      <LwMetricsDonutChart
        {...baseProps}
        data={[
          { x: 'On Hold', y: 3 },
          { x: 'No remediation', y: 7 },
        ]}
        colorScale={['red', 'blue']}
        showLegend
      />,
    );

    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(['On Hold: 3', 'No remediation: 7']);
    expect(rows.map((row) => row.style.getPropertyValue('--lw-metrics-donut-swatch'))).toEqual([
      'red',
      'blue',
    ]);
  });

  it('appends the unit to each row', () => {
    render(<LwMetricsDonutChart {...baseProps} unit='packages' showLegend />);

    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Exact match: 3 packages',
      'Partial match: 7 packages',
      'No match: 13 packages',
    ]);
  });

  it('names the legend with legendAriaLabel when given', () => {
    render(<LwMetricsDonutChart {...baseProps} showLegend legendAriaLabel='Status summary' />);

    const legend = screen.getByRole('list', { name: 'Status summary' });
    expect(within(legend).getByText('Exact match: 3')).toBeInTheDocument();
  });

  it.each(['right', 'bottom', 'responsive'] as const)(
    'applies the %s position class',
    (position) => {
      const { container } = render(
        <LwMetricsDonutChart {...baseProps} showLegend legendPosition={position} />,
      );

      expect(container.querySelector('.lw-c-metrics-donut-chart')).toHaveClass(
        'lw-m-legend',
        `lw-m-legend-${position}`,
      );
    },
  );

  it('defaults the legend to the right of the ring', () => {
    const { container } = render(<LwMetricsDonutChart {...baseProps} showLegend />);

    expect(container.querySelector('.lw-c-metrics-donut-chart')).toHaveClass('lw-m-legend-right');
  });
});

const INNER_RING = {
  data: [
    { status: 'patch', value: 3 },
    { status: 'minor', value: 5 },
    { status: 'major', value: 5 },
    { status: 'differentMajor', value: 2 },
  ],
  under: 'partial',
};

const OUTER_RING = {
  data: [
    { status: 'critical', value: 23 },
    { status: 'important', value: 76 },
    { status: 'moderate', value: 27 },
    { status: 'low', value: 15 },
  ],
  under: 'exact',
};

it('renders a nested inner ring with more slices when innerRing is provided', () => {
  const { container: plain } = render(
    <LwMetricsDonutChart data={OUTER_DATA} width={320} height={280} title='75%' />,
  );
  const plainSliceCount = plain.querySelectorAll('path').length;

  const { container: nested } = render(
    <LwMetricsDonutChart
      data={OUTER_DATA}
      width={320}
      height={280}
      title='75%'
      subTitle='packages matched'
      innerRing={INNER_RING}
    />,
  );

  // The nested ring adds its own slices on top of the main ring's.
  expect(nested.querySelectorAll('path').length).toBeGreaterThan(plainSliceCount);
  // Center title still renders (moved to the inner ring).
  expect(within(nested).getByText('75%')).toBeInTheDocument();
});

it('renders a third ring outside the main one when outerRing is provided', () => {
  const { container: twoRing } = render(
    <LwMetricsDonutChart
      data={OUTER_DATA}
      width={320}
      height={280}
      title='75%'
      innerRing={INNER_RING}
    />,
  );
  const twoRingSliceCount = twoRing.querySelectorAll('path').length;

  const { container: threeRing } = render(
    <LwMetricsDonutChart
      data={OUTER_DATA}
      width={320}
      height={280}
      title='75%'
      subTitle='packages matched'
      innerRing={INNER_RING}
      outerRing={OUTER_RING}
    />,
  );

  expect(threeRing.querySelectorAll('path').length).toBeGreaterThan(twoRingSliceCount);
  // Center title still renders on the innermost ring.
  expect(within(threeRing).getByText('75%')).toBeInTheDocument();
});

describe('buildRingSeries', () => {
  it('returns null without a ring, without data, or when the target slice is empty', () => {
    expect(buildRingSeries(undefined, MAIN_SLICES)).toBeNull();
    expect(
      buildRingSeries({ ...INNER_RING, data: [{ status: 'patch', value: 0 }] }, MAIN_SLICES),
    ).toBeNull();
    expect(buildRingSeries({ ...INNER_RING, under: 'missing' }, MAIN_SLICES)).toBeNull();
    expect(
      buildRingSeries(INNER_RING, [
        { x: 'exact', y: 10, status: 'exact' },
        { x: 'partial', y: 0, status: 'partial' },
      ]),
    ).toBeNull();
  });

  it('pads the ring so its slices sit beneath the named main slice', () => {
    // Exact 60, Partial 15, None 25. The inner ring already sums to 15.
    const series = buildRingSeries(INNER_RING, MAIN_SLICES);

    expect(series?.data.map(({ y }) => y)).toEqual([60, 3, 5, 5, 2, 25]);
    expect(series?.colorScale).toEqual([
      'transparent',
      paint('patch'),
      paint('minor'),
      paint('major'),
      paint('differentMajor'),
      'transparent',
    ]);
    expect(series?.data[0].isGap).toBe(true);
    expect(series?.data[5].isGap).toBe(true);
  });

  it('scales the slices to fill the arc and keeps the real values for tooltips', () => {
    // 141 CVEs scaled into the 60-wide Exact arc; nothing before it, 40 after.
    const series = buildRingSeries(OUTER_RING, MAIN_SLICES);
    const colored = series?.data.filter(({ isGap }) => !isGap) ?? [];

    expect(colored.reduce((total, { y }) => total + y, 0)).toBeCloseTo(60);
    expect(colored.map(({ value }) => value)).toEqual([23, 76, 27, 15]);
    expect(series?.data[0].y).toBe(0);
    expect(series?.data[series.data.length - 1].y).toBe(40);
  });

  it('spans the full circle in status colors when `under` is omitted', () => {
    const series = buildRingSeries({ data: OUTER_DATA }, MAIN_SLICES);

    expect(series?.data.map(({ y }) => y)).toEqual([60, 15, 25]);
    expect(series?.colorScale).toEqual([paint('exact'), paint('partial'), paint('none')]);
  });
});

describe('slice text', () => {
  it('formats name and value, with the unit when given', () => {
    expect(formatSlice()({ datum: { x: 'Exact match', y: 60 } })).toBe('Exact match: 60');
    expect(formatSlice('packages')({ datum: { x: 'Exact match', y: 60 } })).toBe(
      'Exact match: 60 packages',
    );
  });

  it('labels ring slices with their real value and unit, and gaps with nothing', () => {
    const label = ringLabel('CVEs');
    expect(label({ datum: { x: 'Critical', y: 12.5, value: 23 } })).toBe('Critical: 23 CVEs');
    expect(label({ datum: { x: '__gap', y: 40, value: 0, isGap: true } })).toBeNull();
  });

  it('picks the singular or plural from a { one, other } unit', () => {
    const unit = { one: 'CVE', other: 'CVEs' };
    expect(ringLabel(unit)({ datum: { x: 'Low', y: 1, value: 1 } })).toBe('Low: 1 CVE');
    expect(formatSlice(unit)({ datum: { x: 'Low', y: 2 } })).toBe('Low: 2 CVEs');
  });
});

describe('fitCenterText', () => {
  it('keeps the base sizes when the text fits the hole', () => {
    const fit = fitCenterText(120, '96%', 'packages matched', 36, 14);
    expect(fit.titleSize).toBe(36);
    expect(fit.subTitleSize).toBe(14);
  });

  it('shrinks both lines by one factor in a small hole, keeping their ratio', () => {
    const fit = fitCenterText(45, '96%', 'packages matched', 36, 14);
    expect(fit.titleSize).toBeLessThan(36);
    expect(fit.titleSize / fit.subTitleSize).toBeCloseTo(36 / 14);
    // The subtitle's estimated width fits the hole's diameter.
    expect('packages matched'.length * 0.55 * fit.subTitleSize).toBeLessThan(90);
  });

  it('centers the block: title above center, subtitle below, edges equidistant', () => {
    const { titleSize, subTitleSize, titleDy, subTitleDy } = fitCenterText(
      120,
      '96%',
      'packages matched',
      36,
      14,
    );
    const top = titleDy - (0.71 * titleSize) / 2;
    const bottom = subTitleDy + (0.71 * subTitleSize) / 2;
    expect(titleDy).toBeLessThan(0);
    expect(subTitleDy).toBeGreaterThan(0);
    expect(top + bottom).toBeCloseTo(0);
  });

  it('centers a lone title on the hole', () => {
    expect(fitCenterText(120, '23', undefined, 36, 14).titleDy).toBeCloseTo(0);
  });
});
