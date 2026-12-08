import { render, screen } from '@testing-library/react';

import StartupSkeleton from './StartupSkeleton';

it('renders a labelled status region while the startup gates resolve', () => {
  render(<StartupSkeleton />);

  expect(screen.getByRole('status', { name: 'Loading Lightwell' })).toBeInTheDocument();
});

it('accepts a contextual label', () => {
  render(<StartupSkeleton label='Loading repositories' />);

  expect(screen.getByRole('status', { name: 'Loading repositories' })).toBeInTheDocument();
});
