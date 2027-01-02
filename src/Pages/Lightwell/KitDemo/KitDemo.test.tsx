import { act, fireEvent, render, screen } from '@testing-library/react';

import KitDemo from './KitDemo';
import { KIT_DEMO_STEPS } from './steps/steps';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

it('walks every step from the hand-written baseline to the popover overflow', () => {
  render(<KitDemo />);

  expect(screen.getByRole('heading', { name: 'Kit, live' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  expect(screen.getByText('Tech preview')).toBeInTheDocument();

  next();
  expect(screen.getByRole('heading', { name: 'Build the labels' })).toBeInTheDocument();
  expect(screen.getByText('Technology Preview')).toBeInTheDocument();
  // Each row's timer is scheduled after the previous row renders.
  for (let row = 0; row < 10; row += 1) {
    act(() => {
      jest.runOnlyPendingTimers();
    });
  }
  expect(screen.getByText('label.css')).toBeInTheDocument();

  next();
  expect(screen.getByText('Predisclosure')).toBeInTheDocument();

  next();
  expect(screen.getByRole('button', { name: '2 more' })).toBeInTheDocument();

  next();
  expect(screen.getByRole('button', { name: 'Show 2 more' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  const last = KIT_DEMO_STEPS.length - 1;
  expect(screen.getByText(`Step ${last} of ${last}`)).toBeInTheDocument();
});

it('jumps from the rail and shows the code panel on request', () => {
  render(<KitDemo />);

  fireEvent.click(screen.getByRole('button', { name: /A group/ }));
  expect(screen.getByRole('button', { name: /A group/ })).toHaveAttribute('aria-current', 'step');
  expect(screen.queryByText('The code it changes')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Show the code' }));
  expect(screen.getByText('The code it changes')).toBeInTheDocument();
  expect(
    screen.getByText('src/kit/components/primitives/label-group/label-group.tsx'),
  ).toBeInTheDocument();
});
