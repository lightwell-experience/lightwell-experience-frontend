import { fireEvent, render, screen } from '@testing-library/react';

import { LwLabel } from '../label/label';
import { LwLabelGroup } from './label-group';

const labels = [
  <LwLabel key='validated' status='validated' />,
  <LwLabel key='techPreview' status='techPreview' />,
  <LwLabel key='remediated' status='remediated' />,
  <LwLabel key='predisclosure' status='predisclosure' />,
];

it('renders the PF LabelGroup host with the kit class (inline overflow)', () => {
  const { container } = render(<LwLabelGroup numLabels={2}>{labels}</LwLabelGroup>);

  expect(container.querySelector('.pf-v6-c-label-group')).toHaveClass('lw-c-label-group');
  expect(screen.getByText('Validated')).toBeInTheDocument();
  expect(screen.queryByText('Remediated')).not.toBeInTheDocument();
  // PF owns the inline "N more" toggle.
  expect(screen.getByRole('button', { name: '2 more' })).toBeInTheDocument();
});

it('folds overflow behind a "+N more" overflow label that opens a popover', async () => {
  const { container } = render(
    <LwLabelGroup numLabels={2} overflowVariant='popover'>
      {labels}
    </LwLabelGroup>,
  );

  expect(container.querySelector('.pf-v6-c-label-group')).toHaveClass('lw-c-label-group');
  expect(screen.queryByText('Remediated')).not.toBeInTheDocument();

  const trigger = screen.getByRole('button', { name: 'Show 2 more' });
  expect(trigger).toHaveTextContent('+2 more');
  expect(trigger.closest('.pf-v6-c-label')).toHaveClass('pf-m-overflow');

  fireEvent.click(trigger);
  expect(await screen.findByText('Remediated')).toBeInTheDocument();
  expect(screen.getByText('Predisclosure')).toBeInTheDocument();
});

it('renders no overflow label when every label fits', () => {
  render(
    <LwLabelGroup numLabels={4} overflowVariant='popover'>
      {labels}
    </LwLabelGroup>,
  );

  expect(screen.getByText('Predisclosure')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /more/ })).not.toBeInTheDocument();
});
