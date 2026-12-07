import { createRef } from 'react';
import { render, screen, within } from '@testing-library/react';

import { LwMetricsTrendChart, type LwMetricsTrendSeries } from './metrics-trend-chart';

const CATEGORIES = ['Sep', 'Oct', 'Nov'];
const YOURS: LwMetricsTrendSeries = { id: 'yours', label: 'Yours', data: [1, 2, 3], fill: 'teal' };
const OTHERS: LwMetricsTrendSeries = {
  id: 'others',
  label: 'Others',
  data: [10, 20, 30],
  fill: 'gray',
};

const renderChart = (series: LwMetricsTrendSeries[], extra = {}) =>
  render(
    <LwMetricsTrendChart
      categories={CATEGORIES}
      series={series}
      width={400}
      height={200}
      a11yTable={{ caption: 'Fixes by month' }}
      {...extra}
    />,
  );

const getPlot = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.lw-c-metrics-trend-chart__plot') as HTMLElement;

describe('LwMetricsTrendChart', () => {
  it('renders a screen-reader table with a row per category and a column per series', () => {
    renderChart([YOURS, OTHERS]);

    expect(screen.getByRole('table', { name: 'Fixes by month' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Yours' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Others' })).toBeInTheDocument();

    const novRow = screen.getByRole('row', { name: /Nov/ });
    expect(
      within(novRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['3', '30']);
  });

  it('hides the plot from assistive tech; the table is the accessible equivalent', () => {
    const { container } = renderChart([YOURS]);

    expect(getPlot(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the legend only when series are stacked', () => {
    const stacked = renderChart([YOURS, OTHERS]);
    expect(within(getPlot(stacked.container)).getByText('Yours')).toBeInTheDocument();
    expect(within(getPlot(stacked.container)).getByText('Others')).toBeInTheDocument();
    stacked.unmount();

    const single = renderChart([YOURS]);
    expect(within(getPlot(single.container)).queryByText('Yours')).not.toBeInTheDocument();
  });

  it('merges className onto the host root and forwards containerRef to it', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = renderChart([YOURS], { className: 'extra', containerRef: ref });

    const root = container.firstElementChild;
    expect(root).toHaveClass('lw-c-metrics-trend-chart', 'extra');
    expect(ref.current).toBe(root);
  });
});
