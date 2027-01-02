import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InfoCircleIcon from '@patternfly/react-icons/dist/esm/icons/info-circle-icon';

import type { LwStatus } from 'kit/components/components.config';
import { LwLabel } from './label';

const getHost = (text: string) => screen.getByText(text).closest('.pf-v6-c-label');

it('renders the PF Label host with the kit class and PF defaults', () => {
  render(<LwLabel>Default</LwLabel>);

  const host = getHost('Default');
  expect(host).toHaveClass('lw-c-label');
  expect(host).not.toHaveClass('pf-m-compact');
  expect(host).not.toHaveClass('pf-m-outline');
});

it('passes PF variants through to the host', () => {
  render(
    <LwLabel color='purple' variant='outline' isCompact icon={<InfoCircleIcon />}>
      Configured
    </LwLabel>,
  );

  const host = getHost('Configured');
  expect(host).toHaveClass('pf-m-purple');
  expect(host).toHaveClass('pf-m-outline');
  expect(host).toHaveClass('pf-m-compact');
  expect(host?.querySelector('.pf-v6-c-label__icon svg')).toBeInTheDocument();
});

it('merges call-site className onto the host root', () => {
  render(<LwLabel className='call-site'>Merged</LwLabel>);

  const host = getHost('Merged');
  expect(host).toHaveClass('lw-c-label');
  expect(host).toHaveClass('call-site');
});

it.each<[LwStatus, string[], string[], boolean]>([
  ['techPreview', ['pf-m-purple'], ['pf-m-outline'], true],
  ['validated', ['pf-m-purple', 'pf-m-outline'], [], false],
  ['remediated', ['pf-m-orange', 'pf-m-outline'], [], false],
  ['predisclosure', ['pf-m-orange'], ['pf-m-outline'], false],
])('maps status "%s" to its presentation', (status, has, hasNot, hasIcon) => {
  render(<LwLabel status={status}>Status</LwLabel>);

  const host = getHost('Status');
  has.forEach((cls) => expect(host).toHaveClass(cls));
  hasNot.forEach((cls) => expect(host).not.toHaveClass(cls));
  expect(!!host?.querySelector('.pf-v6-c-label__icon')).toBe(hasIcon);
});

it('lets call-site PF props win over the status map', () => {
  render(
    <LwLabel status='techPreview' isCompact variant='outline'>
      Override
    </LwLabel>,
  );

  const host = getHost('Override');
  expect(host).toHaveClass('pf-m-purple', 'pf-m-outline', 'pf-m-compact');
});

it('renders a plain (non-interactive) label without a popover', () => {
  render(<LwLabel status='techPreview'>Static</LwLabel>);

  expect(screen.queryByRole('button', { name: 'Static' })).not.toBeInTheDocument();
});

it('becomes a button that opens its popover when popover content is provided', async () => {
  render(
    <LwLabel status='techPreview' popover={{ hasHeader: 'Popover title', hasBody: 'Popover body' }}>
      Trigger
    </LwLabel>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Trigger' }));

  expect(await screen.findByText('Popover title')).toBeInTheDocument();
  expect(screen.getByText('Popover body')).toBeInTheDocument();
});

describe('copy', () => {
  it('copies on click and shows "Copied", with no tooltip before hover or focus', async () => {
    const user = userEvent.setup();
    render(<LwLabel copy='pip install lightwell==1.0'>1.0</LwLabel>);

    expect(document.querySelector('.pf-v6-c-tooltip')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '1.0' }));

    await expect(navigator.clipboard.readText()).resolves.toBe('pip install lightwell==1.0');
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('describes the focused copy button, and dismisses when focus moves on', async () => {
    const user = userEvent.setup();
    render(
      <>
        <LwLabel copy='a==1'>1</LwLabel>
        <LwLabel copy='a==2'>2</LwLabel>
      </>,
    );
    const first = screen.getByRole('button', { name: '1' });

    await user.tab();
    expect(first).toHaveFocus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Copy');
    expect(first).toHaveAttribute('aria-describedby', tooltip.id);

    await user.tab();
    const second = screen.getByRole('button', { name: '2' });
    expect(second).toHaveFocus();
    // The first label's tooltip closes; only the second one's remains.
    await waitFor(() => expect(screen.getAllByRole('tooltip')).toHaveLength(1));
    expect(second).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id);
    expect(first).not.toHaveAttribute('aria-describedby');
  });
});

describe('status paint', () => {
  it('paints a status with shared colours (label background and text) and its default text', () => {
    render(<LwLabel status='exactMatch' />);
    const label = screen.getByText('Exact match').closest('.pf-v6-c-label') as HTMLElement;
    expect(label.style.getPropertyValue('--pf-v6-c-label--BackgroundColor')).toContain(
      '--pf-t--global--color--nonstatus--green--300',
    );
    expect(label.style.getPropertyValue('--pf-v6-c-label--Color')).toContain('on-green');
  });
});
