import { render, screen } from '@testing-library/react';

import {
  buildBarTooltipLabel,
  getBarTooltipOrientation,
  LwMetricsStackChart,
} from './metrics-stack-chart';

it('renders the stack host and screen-reader table', () => {
  const { container } = render(
    <LwMetricsStackChart
      series={[
        {
          id: 'exact',
          label: 'Exact match',
          data: [{ x: 'maven', y: 10, fill: 'green', supported: true }],
        },
        {
          id: 'partial',
          label: 'Partial match',
          data: [{ x: 'maven', y: 2, fill: 'orange', supported: true }],
        },
      ]}
      width={500}
      height={200}
      a11yTable={{
        caption: 'Package matches by ecosystem',
        columns: ['Exact match', 'Partial match'],
        rows: [{ rowHeader: 'Maven', values: [10, 2] }],
      }}
    />,
  );

  expect(container.querySelector('.lw-c-metrics-stack-chart')).toBeTruthy();
  expect(screen.getByText('Package matches by ecosystem')).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Exact match' })).toBeInTheDocument();
});

describe('buildBarTooltipLabel', () => {
  const bar = { x: 'Java', y: 5, fill: 'red' };

  it('is null for an empty bar', () => {
    expect(buildBarTooltipLabel('Partial match', { ...bar, y: 0 })).toBeNull();
  });

  it('notes an unsupported ecosystem', () => {
    expect(buildBarTooltipLabel('No match', { ...bar, supported: false }, 'packages')).toBe(
      'No match: 5 packages (ecosystem unsupported)',
    );
  });

  it('lists the breakdown under the base line, named from the registry, with shares', () => {
    expect(
      buildBarTooltipLabel(
        'Partial match',
        {
          ...bar,
          breakdown: [
            { status: 'patch', value: 1, share: 20 },
            { status: 'differentMajor', value: 2, share: 7.7 },
            { label: 'Custom', value: 3 },
          ],
        },
        { one: 'package', other: 'packages' },
      ),
    ).toBe(
      'Partial match: 5 packages\nSame patch: 1 (20%)\nNone (different major): 2 (7.7%)\nCustom: 3',
    );
  });

  it('uses the singular unit for a count of 1 and the bare count without a unit', () => {
    const unit = { one: 'package', other: 'packages' };
    expect(buildBarTooltipLabel('Exact match', { ...bar, y: 1 }, unit)).toBe(
      'Exact match: 1 package',
    );
    expect(buildBarTooltipLabel('Exact match', bar)).toBe('Exact match: 5');
  });
});

describe('getBarTooltipOrientation', () => {
  it('opens toward the middle of the chart', () => {
    const orient = getBarTooltipOrientation(600);
    expect(orient({ x: 100 })).toBe('right');
    expect(orient({ x: 500 })).toBe('left');
  });
});
