import { Button } from '@patternfly/react-core';
import { render, screen } from '@testing-library/react';

import {
  PageChromeSlot,
  PageChromeSlotFooter,
  PageChromeSlots,
  PageTitleStack,
} from '../page-chrome-slots';
import { LwPageHeader } from './page-header';

const title = 'Repositories';
const description = 'Manage Lightwell repositories and notification preferences.';
const actionLabel = 'Notifications';
const actions = <Button>{actionLabel}</Button>;

it('renders the title without a Hero host', () => {
  const { container } = render(<LwPageHeader title={title} />);

  expect(container.querySelector('.pf-v6-c-hero')).toBeNull();
  expect(container.querySelector('.lw-c-page-header')).toBeTruthy();
  expect(container.querySelector('.lw-c-page-hero')).toBeNull();
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('renders title, description, and actions', () => {
  render(<LwPageHeader title={title} description={description} actions={actions} />);

  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByRole('paragraph')).toHaveTextContent(description);
  expect(screen.getByRole('button', { name: actionLabel })).toBeInTheDocument();
});

it('merges call-site className onto the Flex root', () => {
  const { container } = render(<LwPageHeader title={title} className='lw-page-header-test' />);
  const root = container.querySelector('.lw-c-page-header');

  expect(root).toHaveClass('lw-page-header-test');
});

it('passthrough mode renders children and skips slots', () => {
  render(
    <LwPageHeader title={title} description={description} actions={actions}>
      <p>Custom chrome</p>
    </LwPageHeader>,
  );

  expect(screen.getByText('Custom chrome')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: actionLabel })).not.toBeInTheDocument();
});

it('renders ReactNode description without wrapping it in a paragraph', () => {
  render(
    <LwPageHeader
      title={title}
      description={
        <>
          <p>Intro copy</p>
          <div role='status'>Trailing note</div>
        </>
      }
    />,
  );

  expect(screen.getByText('Intro copy')).toBeInTheDocument();
  expect(screen.getByText('Trailing note')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Trailing note');
});

it('renders skeleton lines in place of the title and description while loading', () => {
  render(<PageTitleStack isLoading title={title} description='Description' />);

  expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
  expect(screen.queryByText('Description')).not.toBeInTheDocument();
  expect(screen.getByText('Loading page title')).toBeInTheDocument();
  expect(screen.getByText('Loading page description')).toBeInTheDocument();
  expect(screen.getByText('Loading page title').closest('.lw-c-page-title-stack')).toHaveAttribute(
    'aria-busy',
    'true',
  );
});

it('renders titleAction in the same row as the title heading', () => {
  render(<PageTitleStack title={title} titleAction={<button type='button'>Help</button>} />);

  const row = screen.getByRole('heading', { name: title }).parentElement;
  expect(row).toHaveClass('lw-c-page-title-stack__title');
  expect(row).toContainElement(screen.getByRole('button', { name: 'Help' }));
});

it('ignores titleAction when title is a custom node', () => {
  render(
    <PageTitleStack
      title={<h2>Custom title</h2>}
      titleAction={<button type='button'>Help</button>}
    />,
  );

  expect(screen.getByRole('heading', { name: 'Custom title' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Help' })).not.toBeInTheDocument();
});

it('hero surface uses Hero host and both page-header classes', () => {
  const { container } = render(<LwPageHeader hero title={title} />);

  const root = container.querySelector('.pf-v6-c-hero');
  expect(root).toBeTruthy();
  expect(root).toHaveClass('lw-c-page-header');
  expect(root).toHaveClass('lw-c-page-hero');
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
});

it('PageTitleStack appends labels in the title row after the heading', () => {
  render(<PageTitleStack title={title} labels={<span>Status label</span>} />);

  const heading = screen.getByRole('heading', { name: title });
  const row = heading.closest('.lw-c-page-title-stack__title');
  expect(row).toHaveClass('lw-m-has-labels');
  expect(heading.nextElementSibling).toHaveClass('lw-c-page-title-stack__labels');
  expect(heading.nextElementSibling).toHaveTextContent('Status label');
});

it('hero passthrough composes PageChromeSlots children', () => {
  const { container } = render(
    <LwPageHeader hero bodyWidth='100%'>
      <PageChromeSlots>
        <PageChromeSlot>
          <PageTitleStack title={title} description={description} />
          <PageChromeSlotFooter>
            <p>Pipeline metrics</p>
          </PageChromeSlotFooter>
        </PageChromeSlot>
        <PageChromeSlot>
          <p>Status summary</p>
        </PageChromeSlot>
      </PageChromeSlots>
    </LwPageHeader>,
  );

  expect(container.querySelectorAll('.lw-c-page-header-chrome-slots')).toHaveLength(1);
  expect(container.querySelectorAll('.lw-c-page-header-chrome-slot')).toHaveLength(2);
  expect(container.querySelector('.lw-c-page-header-chrome-slot__footer')).toHaveTextContent(
    'Pipeline metrics',
  );
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByText('Status summary')).toBeInTheDocument();
  expect(screen.getByText('Pipeline metrics')).toBeInTheDocument();
});
