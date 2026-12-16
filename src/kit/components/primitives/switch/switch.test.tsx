import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LwSwitch } from './switch';

it('renders a PF switch with the kit class on its root', () => {
  const { container } = render(<LwSwitch id='alerts' aria-label='Email alerts' isChecked />);

  expect(screen.getByRole('switch', { name: 'Email alerts' })).toBeChecked();
  expect(container.querySelector('.pf-v6-c-switch')).toHaveClass('lw-c-switch');
});

it('calls onChange with the new checked state', async () => {
  const user = userEvent.setup();
  const onChange = jest.fn();
  render(<LwSwitch id='alerts' aria-label='Email alerts' isChecked={false} onChange={onChange} />);

  await user.click(screen.getByRole('switch', { name: 'Email alerts' }));

  expect(onChange).toHaveBeenCalledWith(expect.anything(), true);
});
