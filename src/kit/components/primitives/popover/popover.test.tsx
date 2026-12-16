import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LwLabel } from '../label/label';
import { LwPopover } from './popover';

const renderPopover = () =>
  render(
    <>
      <LwPopover
        hasHeader='Popover title'
        hasBody='Popover body'
        hasTrigger={<button type='button'>Open</button>}
      />
      <button type='button'>Elsewhere</button>
    </>,
  );

describe('deferred mount', () => {
  it('adds no node around the trigger until it is clicked', () => {
    const { container } = renderPopover();

    // PF's Popper wraps an eager trigger in a `display: contents` div.
    expect(container.firstElementChild).toBe(screen.getByRole('button', { name: 'Open' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens on the first click, then toggles from the trigger', async () => {
    const user = userEvent.setup();
    renderPopover();
    const trigger = screen.getByRole('button', { name: 'Open' });

    await user.click(trigger);
    expect(await screen.findByRole('dialog')).toHaveTextContent('Popover body');

    await user.click(trigger);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(trigger);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('closes on outside click, Escape and the close button', async () => {
    const user = userEvent.setup();
    renderPopover();
    const trigger = screen.getByRole('button', { name: 'Open' });

    await user.click(trigger);
    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(trigger);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(trigger);
    const dialog = await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  it('opens from the keyboard', async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.tab();
    const trigger = screen.getByRole('button', { name: 'Open' });
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Popover body');

    // PF's focus trap moves focus in, and hands it back to the trigger on Escape.
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('works with a component trigger (an LwLabel popover)', async () => {
    const user = userEvent.setup();
    render(
      <LwLabel status='techPreview' popover={{ hasHeader: 'Preview', hasBody: 'Preview body' }}>
        Technology Preview
      </LwLabel>,
    );

    await user.click(screen.getByRole('button', { name: 'Technology Preview' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Preview body');
  });

  it('mounts PF immediately when the caller controls it', () => {
    render(
      <LwPopover
        hasBody='Controlled body'
        isVisible
        hasTrigger={<button type='button'>Open</button>}
      />,
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('Controlled body');
  });
});
