import { Tab } from '@patternfly/react-core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LwTabs } from './tabs';

const ITEMS = [
  { eventKey: 'one', title: 'One', content: <p>Panel one</p> },
  { eventKey: 'two', title: 'Two', content: <p>Panel two</p> },
];

it('renders items as tabs with their panel content', () => {
  render(<LwTabs aria-label='Choice' items={ITEMS} activeKey='one' />);

  expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'false');
  expect(screen.getByText('Panel one')).toBeVisible();
});

it('unmounts inactive panels by default so poppers inside them cannot pin to the viewport', () => {
  render(<LwTabs aria-label='Choice' items={ITEMS} activeKey='one' />);

  expect(screen.queryByText('Panel two')).not.toBeInTheDocument();
});

it('keeps inactive panels mounted when the call site opts out', () => {
  render(<LwTabs aria-label='Choice' items={ITEMS} activeKey='one' unmountOnExit={false} />);

  expect(screen.getByText('Panel two')).not.toBeVisible();
});

it('calls onSelect with the clicked eventKey', async () => {
  const user = userEvent.setup();
  const onSelect = jest.fn();
  render(<LwTabs aria-label='Choice' items={ITEMS} activeKey='one' onSelect={onSelect} />);

  await user.click(screen.getByRole('tab', { name: 'Two' }));

  expect(onSelect).toHaveBeenCalledWith('two');
});

it('omits items marked isHidden', () => {
  render(
    <LwTabs
      aria-label='Choice'
      items={[ITEMS[0], { ...ITEMS[1], isHidden: true }]}
      activeKey='one'
    />,
  );

  expect(screen.queryByRole('tab', { name: 'Two' })).not.toBeInTheDocument();
});

it('renders passthrough children instead of items when both are given', () => {
  render(
    <LwTabs aria-label='Choice' items={ITEMS} activeKey='custom'>
      <Tab eventKey='custom' title='Custom' />
    </LwTabs>,
  );

  expect(screen.getByRole('tab', { name: 'Custom' })).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'One' })).not.toBeInTheDocument();
});
