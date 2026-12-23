import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Label } from '@patternfly/react-core';

import { LwTooltip } from './tooltip';

it('defaults the trigger to a circle plain LwButton', async () => {
  const user = userEvent.setup();
  render(<LwTooltip content='Help copy' />);

  const trigger = screen.getByRole('button', { name: 'More information' });
  expect(trigger).toHaveClass('lw-c-button');
  expect(trigger).toHaveClass('pf-m-circle');

  await user.hover(trigger);
  expect(await screen.findByText('Help copy')).toBeInTheDocument();
});

it('lets call-site children own the trigger', async () => {
  const user = userEvent.setup();
  render(
    <LwTooltip content='Custom trigger tip'>
      <button type='button'>Custom</button>
    </LwTooltip>,
  );

  expect(screen.queryByRole('button', { name: 'More information' })).not.toBeInTheDocument();
  await user.hover(screen.getByRole('button', { name: 'Custom' }));
  expect(await screen.findByText('Custom trigger tip')).toBeInTheDocument();
});

describe('deferred mount', () => {
  it('adds no node around the trigger until it is hovered or focused', () => {
    const { container } = render(
      <LwTooltip content='Deferred tip'>
        <span tabIndex={0}>Detail</span>
      </LwTooltip>,
    );

    // PF's Popper wraps an eager trigger in a `display: contents` div.
    expect(container.firstElementChild).toBe(screen.getByText('Detail'));
    expect(screen.queryByText('Deferred tip')).not.toBeInTheDocument();
  });

  it('shows on first hover and describes the trigger while visible', async () => {
    const user = userEvent.setup();
    render(
      <LwTooltip content='Deferred tip'>
        <span tabIndex={0}>Detail</span>
      </LwTooltip>,
    );
    const trigger = screen.getByText('Detail');

    await user.hover(trigger);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Deferred tip');
    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);

    await user.unhover(trigger);
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    expect(trigger).not.toHaveAttribute('aria-describedby');
  });

  it('keeps focus on the trigger when focus mounts it, and closes on Escape', async () => {
    const user = userEvent.setup();
    render(
      <LwTooltip content='Deferred tip'>
        <span tabIndex={0}>Detail</span>
      </LwTooltip>,
    );

    await user.tab();
    const trigger = screen.getByText('Detail');
    expect(trigger).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Deferred tip');
    expect(trigger).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  });

  it('keeps the trigger’s own handlers', async () => {
    const user = userEvent.setup();
    const onMouseEnter = jest.fn();
    render(
      <LwTooltip content='Deferred tip'>
        <span onMouseEnter={onMouseEnter}>Detail</span>
      </LwTooltip>,
    );

    await user.hover(screen.getByText('Detail'));
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
  });

  it('defers a component trigger, found by id, with no wrapper node', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <LwTooltip content='Label tip'>
        <Label>Version</Label>
      </LwTooltip>,
    );
    const label = container.firstElementChild as HTMLElement;

    expect(label).toHaveClass('pf-v6-c-label');
    expect(screen.queryByText('Label tip')).not.toBeInTheDocument();

    await user.hover(screen.getByText('Version'));
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Label tip');
    expect(label).toHaveAttribute('aria-describedby', tooltip.id);
  });

  it('falls back to an immediate PF tooltip when a component drops the id', async () => {
    const user = userEvent.setup();
    const NoId = ({ children }: { id?: string; children: string }) => (
      <span tabIndex={0}>{children}</span>
    );
    render(
      <LwTooltip content='Fallback tip'>
        <NoId>Opaque</NoId>
      </LwTooltip>,
    );

    await user.hover(screen.getByText('Opaque'));
    expect(await screen.findByText('Fallback tip')).toBeInTheDocument();
  });

  it('mounts PF immediately when the caller controls visibility', () => {
    render(
      <LwTooltip content='Controlled tip' isVisible>
        <span>Detail</span>
      </LwTooltip>,
    );

    expect(screen.getByText('Controlled tip')).toBeInTheDocument();
  });
});
