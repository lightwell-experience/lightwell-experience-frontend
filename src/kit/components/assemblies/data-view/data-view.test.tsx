import { useState } from 'react';
import dayjs from 'dayjs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataViewState } from '@patternfly/react-data-view/dist/dynamic/DataView';
import { Tbody, Td, Tr } from '@patternfly/react-table';
import { EmptyStateFooter } from '@patternfly/react-core';
import LockIcon from '@patternfly/react-icons/dist/esm/icons/lock-icon';

import { LwDataView, mergeCell, type LwDataViewColumn, type LwDataViewTh } from './data-view';
import { LwDataViewToolbar } from './data-view-toolbar/data-view-toolbar';

// JSDOM has no matchMedia → useLwBreakpoint returns 'lg'. Below the default inline
// breakpoint ('2xl') the panel is the standard drawer overlay; `INLINE` puts it inline
// beside the table, for tests of the in-place structure.
const INLINE = { inline: 'lg' } as const;

const columns = [{ header: 'Name' }, { header: 'Status' }];
const rows = [
  [{ cell: 'Row one' }, { cell: 'OK' }],
  [{ cell: 'Row two' }, { cell: 'OK' }],
];

it('renders rows at PF default density (never compact)', () => {
  render(<LwDataView aria-label='Example table' columns={columns} rows={rows} />);

  const table = screen.getByRole('grid', { name: 'Example table' });
  expect(table).toBeInTheDocument();
  expect(table).not.toHaveClass('pf-m-compact');
  expect(screen.getByText('Row one')).toBeInTheDocument();
  expect(screen.getByText('Row two')).toBeInTheDocument();
});

// ─── Scroll wrappers (always on — D30; sticky header held — D26) ─────────────

it('always renders exactly one scroll-wrapper pair', () => {
  const { container } = render(
    <LwDataView aria-label='Scrollable table' columns={columns} rows={rows} />,
  );

  expect(container.querySelectorAll('.pf-v6-c-scroll-outer-wrapper')).toHaveLength(1);
  expect(container.querySelectorAll('.pf-v6-c-scroll-inner-wrapper')).toHaveLength(1);
});

it('does not enable sticky header', () => {
  render(<LwDataView aria-label='Scrollable table' columns={columns} rows={rows} />);

  expect(screen.getByRole('grid', { name: 'Scrollable table' })).not.toHaveClass(
    'pf-m-sticky-header',
  );
});

it('nests the default empty state inside the outer scroll wrapper, as a sibling of the inner wrapper', () => {
  const { container } = render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ hasActiveFilters: true, onClearFilters: jest.fn() }}
    />,
  );

  const outer = container.querySelector('.pf-v6-c-scroll-outer-wrapper');
  expect(outer).toBeInTheDocument();
  expect(within(outer as HTMLElement).getByText('No results found')).toBeInTheDocument();
  // Sibling of the inner wrapper (not nested inside the scrollable region),
  // both direct children of the outer wrapper.
  const inner = container.querySelector('.pf-v6-c-scroll-inner-wrapper');
  const emptyState = container.querySelector('.pf-v6-c-empty-state');
  expect(inner?.parentElement).toBe(outer);
  expect(emptyState?.parentElement).toBe(outer);
});

// ─── Card wrapper (D19) ────────────────────────────────────────────────────────
// Default-on: the surface chrome VulnerabilityTable.tsx used to supply via a
// hand-rolled Card should come free from the assembly, not page-local JSX.

it('wraps the table in a Card by default', () => {
  const { container } = render(
    <LwDataView aria-label='Carded table' columns={columns} rows={rows} />,
  );

  expect(container.querySelector('.pf-v6-c-card')).toBeInTheDocument();
  expect(container.querySelector('.pf-v6-c-card .pf-v6-c-table')).toBeInTheDocument();
});

it('renders without a Card when isCardless is set', () => {
  const { container } = render(
    <LwDataView aria-label='Cardless table' columns={columns} rows={rows} isCardless />,
  );

  expect(container.querySelector('.pf-v6-c-card')).not.toBeInTheDocument();
});

describe('hasBackground', () => {
  const search = { value: '', onChange: () => {}, placeholder: 'Search items' };
  const surfaced = (container: HTMLElement) =>
    container.querySelector('.pf-v6-c-table')?.classList.contains('pf-m-no-plain-on-glass');

  it("'auto' keeps a table without toolbar chrome plain", () => {
    const { container } = render(<LwDataView aria-label='Plain' columns={columns} rows={rows} />);
    expect(surfaced(container)).toBe(false);
  });

  it("'auto' paints the table when a built-in toolbar is present", () => {
    const { container } = render(
      <LwDataView aria-label='Toolbar' columns={columns} rows={rows} search={search} />,
    );
    expect(surfaced(container)).toBe(true);
  });

  it("'auto' paints the table when the caller supplies toolbar children", () => {
    const { container } = render(
      <LwDataView aria-label='Caller toolbar' columns={columns} rows={rows}>
        <LwDataViewToolbar search={search} />
      </LwDataView>,
    );
    expect(surfaced(container)).toBe(true);
  });

  it('true forces the background on without a toolbar', () => {
    const { container } = render(
      <LwDataView aria-label='Forced on' columns={columns} rows={rows} hasBackground />,
    );
    expect(surfaced(container)).toBe(true);
  });

  it('false removes the background even with a toolbar', () => {
    const { container } = render(
      <LwDataView
        aria-label='Forced off'
        columns={columns}
        rows={rows}
        search={search}
        hasBackground={false}
      />,
    );
    expect(surfaced(container)).toBe(false);
  });

  it('keeps the scroll wrappers either way', () => {
    const { container } = render(<LwDataView aria-label='Plain' columns={columns} rows={rows} />);
    expect(container.querySelector('.pf-v6-c-scroll-outer-wrapper')).toBeInTheDocument();
    expect(container.querySelector('.pf-v6-c-scroll-inner-wrapper')).toBeInTheDocument();
  });
});

it('puts the built-in toolbar in CardHeader and the table in CardBody', () => {
  const { container } = render(
    <LwDataView
      aria-label='Carded table with toolbar'
      columns={columns}
      rows={rows}
      search={{ value: '', onChange: () => {}, placeholder: 'Search items' }}
    />,
  );

  const header = container.querySelector('.pf-v6-c-card__header');
  const body = container.querySelector('.pf-v6-c-card__body');
  expect(within(header as HTMLElement).getByPlaceholderText('Search items')).toBeInTheDocument();
  expect(body?.querySelector('.pf-v6-c-table')).toBeInTheDocument();
  expect(header?.querySelector('.pf-v6-c-table')).not.toBeInTheDocument();
});

it('renders no CardHeader when there is no built-in toolbar', () => {
  const { container } = render(
    <LwDataView aria-label='Carded table, no toolbar' columns={columns} rows={rows} />,
  );

  expect(container.querySelector('.pf-v6-c-card__header')).not.toBeInTheDocument();
});

// ─── Default empty state ─────────────────────────────────────────────────────

it('renders the default empty state below the table headers when zero rows are caused by active filters', () => {
  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ hasActiveFilters: true, onClearFilters: jest.fn() }}
    />,
  );

  // Table headers still present
  const grid = screen.getByRole('grid', { name: 'Empty table' });
  expect(grid).toBeInTheDocument();
  // Default empty state visible, rendered AFTER the table and not inside it
  const emptyState = screen.getByText('No results found').closest('.pf-v6-c-empty-state');
  expect(emptyState).toBeInTheDocument();
  expect(grid.compareDocumentPosition(emptyState as Element)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(grid).not.toContainElement(emptyState as HTMLElement);
});

it('renders only the empty state, without table headers, when true empty', () => {
  render(
    <LwDataView
      aria-label='True empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
    />,
  );

  expect(screen.queryByRole('grid', { name: 'True empty table' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader')).not.toBeInTheDocument();
  expect(screen.getByText('No results found')).toBeInTheDocument();
});

it('keeps the default empty state inside the drawer, not beside the whole drawer+panel row, when panel is set', () => {
  const { container } = render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ hasActiveFilters: true, onClearFilters: jest.fn() }}
      responsive={INLINE}
      panel={<div>Panel body</div>}
    />,
  );

  // Inside the drawer's content area, so it stays coupled to the table's column
  // width. Its place relative to the table (sibling of the inner scroll wrapper)
  // is covered by the no-panel test above.
  const drawer = container.querySelector('.pf-v6-c-drawer') as HTMLElement;
  expect(within(drawer).getByText('No results found')).toBeInTheDocument();
  expect(within(drawer).getByRole('grid', { name: 'Empty table' })).toBeInTheDocument();
});

it('renders custom titleText when emptyState.titleText is provided', () => {
  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{
        titleText: 'No vulnerabilities match the current filters',
        hasActiveFilters: true,
      }}
    />,
  );

  expect(screen.getByText('No vulnerabilities match the current filters')).toBeInTheDocument();
});

it('renders bodyText when emptyState.bodyText is provided', () => {
  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ bodyText: 'Reset filters to show more results.', hasActiveFilters: true }}
    />,
  );

  expect(screen.getByText('Reset filters to show more results.')).toBeInTheDocument();
});

it('renders a Reset filters button and calls onClearFilters when clicked', async () => {
  const user = userEvent.setup();
  const handleClear = jest.fn();

  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ hasActiveFilters: true, onClearFilters: handleClear }}
    />,
  );

  const btn = screen.getByRole('button', { name: 'Reset filters' });
  expect(btn).toBeInTheDocument();
  await user.click(btn);
  expect(handleClear).toHaveBeenCalledTimes(1);
});

it('bodyStates[DataViewState.empty] overrides the default in-table when provided', () => {
  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      bodyStates={{
        [DataViewState.empty]: (
          <Tbody>
            <Tr>
              <Td colSpan={columns.length}>Nothing here</Td>
            </Tr>
          </Tbody>
        ),
      }}
    />,
  );

  expect(screen.getByText('Nothing here')).toBeInTheDocument();
  expect(screen.queryByText('No results found')).not.toBeInTheDocument();
});

it('renders toolbar/chrome children above the table inside DataView', () => {
  render(
    <LwDataView aria-label='With chrome' columns={columns} rows={rows}>
      <div data-ouia-component-id='toolbar'>Toolbar</div>
    </LwDataView>,
  );

  expect(screen.getByTestId('toolbar')).toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'With chrome' })).toBeInTheDocument();
});

it('renders footer chrome after the table, still inside DataView', () => {
  render(
    <LwDataView
      aria-label='With footer'
      columns={columns}
      rows={rows}
      footer={<div data-ouia-component-id='bottom-toolbar'>Bottom toolbar</div>}
    >
      <div data-ouia-component-id='top-toolbar'>Top toolbar</div>
    </LwDataView>,
  );

  const topToolbar = screen.getByTestId('top-toolbar');
  const footer = screen.getByTestId('bottom-toolbar');
  const table = screen.getByRole('grid', { name: 'With footer' });

  expect(topToolbar.compareDocumentPosition(table)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(table.compareDocumentPosition(footer)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it('applies selection to the outer DataView so rows become selectable', () => {
  const selection = { onSelect: jest.fn(), isSelected: () => false };
  render(
    <LwDataView
      aria-label='Selectable table'
      columns={columns}
      rows={rows}
      selection={selection}
    />,
  );

  expect(screen.getAllByRole('checkbox')).toHaveLength(rows.length);
});

it('applies wrapperClassName/wrapperStyle/containerOuiaId to the outer DataView host, distinct from the inner table', () => {
  render(
    <LwDataView
      aria-label='Wrapped table'
      columns={columns}
      rows={rows}
      wrapperClassName='custom-wrapper'
      wrapperStyle={{ padding: 8 }}
      containerOuiaId='page-data-view'
    />,
  );

  const wrapper = document.querySelector('[data-ouia-component-id="page-data-view-stack"]');
  expect(wrapper).toBeInTheDocument();
  expect(wrapper).toHaveClass('custom-wrapper');
  expect(wrapper).toHaveStyle({ padding: '8px' });

  expect(
    document.querySelector('[data-ouia-component-id="DataViewTableBasic"]'),
  ).toBeInTheDocument();
});

// ─── Drawer (via LwDrawer) ───────────────────────────────────────────────────

it('renders without Drawer when panel is omitted', () => {
  const { container } = render(<LwDataView aria-label='No drawer' columns={columns} rows={rows} />);

  expect(container.querySelector('.pf-v6-c-drawer')).not.toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'No drawer' })).toBeInTheDocument();
});

it('wraps content in LwDrawer when panel is provided', () => {
  const { container } = render(
    <LwDataView
      aria-label='With drawer'
      columns={columns}
      rows={rows}
      panel={<div data-ouia-component-id='panel-content'>Panel</div>}
      responsive={INLINE}
      isPanelExpanded
    />,
  );

  expect(container.querySelector('.pf-v6-c-drawer')).toHaveClass('pf-m-inline');
  expect(screen.getByTestId('panel-content')).toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'With drawer' })).toBeInTheDocument();
});

it('renders panel as collapsed when isPanelExpanded is false', () => {
  const { container } = render(
    <LwDataView
      aria-label='Collapsed drawer'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Panel</div>}
      isPanelExpanded={false}
    />,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toBeInTheDocument();
  expect(drawer).not.toHaveClass('pf-m-expanded');
});

it('renders panel as expanded when isPanelExpanded is true', () => {
  const { container } = render(
    <LwDataView
      aria-label='Expanded drawer'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Panel</div>}
      isPanelExpanded
    />,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  expect(drawer).toBeInTheDocument();
  expect(drawer).toHaveClass('pf-m-expanded');
});

it('accepts any ReactNode as panel content (not just filter panel)', () => {
  render(
    <LwDataView
      aria-label='Custom panel'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<aside aria-label='Detail view'>Custom content</aside>}
      isPanelExpanded
    />,
  );

  expect(screen.getByRole('complementary', { name: 'Detail view' })).toBeInTheDocument();
  expect(screen.getByText('Custom content')).toBeInTheDocument();
});

it('renders panelHead in DrawerHead', () => {
  render(
    <LwDataView
      aria-label='Panel head'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Body</div>}
      panelHead={<span>Filters</span>}
      isPanelExpanded
    />,
  );

  expect(screen.getByText('Filters')).toBeInTheDocument();
});

it('renders close button when onPanelClose is provided', async () => {
  const user = userEvent.setup();
  const handleClose = jest.fn();

  render(
    <LwDataView
      aria-label='Closeable panel'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Body</div>}
      onPanelClose={handleClose}
      isPanelExpanded
    />,
  );

  const closeButton = screen.getByRole('button', { name: 'Close drawer panel' });
  expect(closeButton).toBeInTheDocument();
  await user.click(closeButton);
  expect(handleClose).toHaveBeenCalledTimes(1);
});

// ─── Drawer structure ────────────────────────────────────────────────────────

it('drawer wraps only the table, not toolbar or footer', () => {
  const { container } = render(
    <LwDataView
      aria-label='Scoped drawer'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Panel</div>}
      isPanelExpanded
      footer={<div data-ouia-component-id='bottom-bar'>Bottom</div>}
    >
      <div data-ouia-component-id='top-bar'>Top</div>
    </LwDataView>,
  );

  const drawer = container.querySelector('.pf-v6-c-drawer');
  const topBar = screen.getByTestId('top-bar');
  const bottomBar = screen.getByTestId('bottom-bar');

  // Toolbar and footer are siblings to the drawer, not children of it
  expect(drawer).toBeInTheDocument();
  expect(drawer!.contains(topBar)).toBe(false);
  expect(drawer!.contains(bottomBar)).toBe(false);

  // Table IS inside the drawer
  const table = screen.getByRole('grid', { name: 'Scoped drawer' });
  expect(drawer!.contains(table)).toBe(true);
});

// ─── Column management ───────────────────────────────────────────────────────

it('renders ColumnManagementModal (closed) when manageColumns is provided', () => {
  render(
    <LwDataView
      aria-label='Managed columns'
      columns={columns}
      rows={rows}
      manageColumns={{
        columns: [{ header: 'Name', key: 'name', isShown: true, isShownByDefault: true }],
        onApply: jest.fn(),
        onReset: jest.fn(),
      }}
    />,
  );

  // Modal is present but closed (PF renders it in the DOM as hidden).
  expect(document.querySelector('.pf-v6-c-modal-box')).not.toBeInTheDocument();
  expect(screen.getByRole('grid', { name: 'Managed columns' })).toBeInTheDocument();
});

it('opens ColumnManagementModal when context onOpenManageColumns is called', async () => {
  const user = userEvent.setup();
  const handleApply = jest.fn();

  render(
    <LwDataView
      aria-label='Managed columns'
      columns={columns}
      rows={rows}
      manageColumns={{
        columns: [{ header: 'Name', key: 'name', isShown: true, isShownByDefault: true }],
        onApply: handleApply,
        onReset: jest.fn(),
      }}
    >
      {/* Toolbar reads onOpenManageColumns from context */}
      <LwDataViewToolbar manageColumns />
    </LwDataView>,
  );

  await user.click(screen.getByRole('button', { name: 'Manage columns' }));
  expect(screen.getByRole('dialog', { name: /manage columns/i })).toBeInTheDocument();
});

it('calls onApply with new columns when the modal is saved', async () => {
  const user = userEvent.setup();
  const handleApply = jest.fn();

  render(
    <LwDataView
      aria-label='Managed columns'
      columns={columns}
      rows={rows}
      manageColumns={{
        columns: [{ header: 'Name', key: 'name', isShown: true, isShownByDefault: true }],
        onApply: handleApply,
        onReset: jest.fn(),
      }}
    >
      <LwDataViewToolbar manageColumns />
    </LwDataView>,
  );

  await user.click(screen.getByRole('button', { name: 'Manage columns' }));
  await user.click(screen.getByRole('button', { name: /save/i }));

  expect(handleApply).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

// ─── Responsive drawer ──────────────────────────────────────────────────────

it('overlays the filter panel over its table, in place, below the inline breakpoint', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <LwDataView
      aria-label='Overlay panel'
      columns={columns}
      rows={rows}
      panel={<div>Panel body</div>}
      panelHead={<span>Filters</span>}
      panelToggle={{}}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Toggle filters' }));
  const panel = await screen.findByText('Panel body');
  // Scoped to the data view: PF's in-place drawer, not the page overlay.
  expect(container).toContainElement(panel);
  const drawer = panel.closest('.pf-v6-c-drawer');
  expect(drawer).toHaveClass('pf-m-expanded');
  expect(drawer).not.toHaveClass('pf-m-inline');
  expect(drawer).not.toHaveClass('pf-m-viewport');
  expect(document.querySelector('.pf-v6-c-backdrop')).toBeNull();
  expect(drawer).toContainElement(screen.getByRole('grid', { name: 'Overlay panel' }));
});

it('sits the panel inline beside the table at responsive.inline', () => {
  const { container } = render(
    <LwDataView
      aria-label='Inline drawer'
      columns={columns}
      rows={rows}
      panel={<div>Panel</div>}
      isPanelExpanded
      responsive={INLINE}
    />,
  );

  expect(container.querySelector('.pf-v6-c-drawer')).toHaveClass('pf-m-inline');
});

// ─── Built-in toolbar ─────────────────────────────────────────────────────────

const paginationProps = {
  itemCount: 100,
  page: 1,
  perPage: 20,
  onSetPage: jest.fn(),
  onPerPageSelect: jest.fn(),
};

it('renders built-in toolbar with search input when search prop is provided', () => {
  render(
    <LwDataView
      aria-label='Toolbar table'
      columns={columns}
      rows={rows}
      search={{ value: '', onChange: jest.fn(), placeholder: 'Search items' }}
      pagination={paginationProps}
    />,
  );

  expect(screen.getByPlaceholderText('Search items')).toBeInTheDocument();
});

it('hides the built-in toolbar during loading state', () => {
  render(
    <LwDataView
      aria-label='Loading table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.loading}
      search={{ value: '', onChange: jest.fn(), placeholder: 'Search items' }}
      pagination={paginationProps}
    />,
  );

  expect(screen.queryByPlaceholderText('Search items')).not.toBeInTheDocument();
});

it('renders bottom pagination by default when pagination has itemCount > 0', () => {
  render(
    <LwDataView
      aria-label='Default bottom pager table'
      columns={columns}
      rows={rows}
      pagination={paginationProps}
    />,
  );

  // Two navigation regions — top and bottom — both rendered by PF's Pagination.
  const paginators = screen.getAllByRole('navigation');
  expect(paginators.length).toBeGreaterThanOrEqual(2);
});

it('hides bottom pagination when showBottomPagination={false}', () => {
  render(
    <LwDataView
      aria-label='No bottom pager table'
      columns={columns}
      rows={rows}
      pagination={paginationProps}
      showBottomPagination={false}
    />,
  );

  // Only the top pagination toolbar item.
  const paginators = screen.getAllByRole('navigation');
  expect(paginators.length).toBe(1);
});

it('hides pagination when itemCount is 0', () => {
  render(
    <LwDataView
      aria-label='Empty pager table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      emptyState={{ hasActiveFilters: true, onClearFilters: jest.fn() }}
      pagination={{ ...paginationProps, itemCount: 0 }}
    />,
  );

  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});

it('hides pagination while every item fits on one page, keeping the rest of the toolbar', () => {
  const { rerender } = render(
    <LwDataView
      aria-label='One page'
      columns={columns}
      rows={rows}
      isResident
      search={{ value: '', onChange: jest.fn(), placeholder: 'Search items' }}
      pagination={{}}
    />,
  );

  // 2 rows at the default 10 per page: nothing to page or resize.
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search items')).toBeInTheDocument();

  // A page size below the row count makes a second page: both pagers return.
  rerender(
    <LwDataView
      aria-label='One page'
      columns={columns}
      rows={rows}
      isResident
      search={{ value: '', onChange: jest.fn(), placeholder: 'Search items' }}
      pagination={{ perPage: 1 }}
    />,
  );
  expect(screen.getAllByRole('navigation')).toHaveLength(2);
});

// ─── Pagination: uncontrolled by default ──────────────────────────────────
// A page should never need to hand-roll `useState(1)` just to turn
// pagination on — omitting page/onSetPage is uncontrolled, not broken.

it('works uncontrolled with only itemCount — defaults perPage from components.config.ts', () => {
  render(
    <LwDataView
      aria-label='Uncontrolled pager'
      columns={columns}
      rows={rows}
      pagination={{ itemCount: 100 }}
    />,
  );

  // Default perPage is 10 (components.config.ts) — 100 items -> 10 pages.
  const currentPageInputs = screen.getAllByLabelText('Current page');
  expect(currentPageInputs[0]).toHaveValue(1);
  expect(currentPageInputs[0]).toHaveAttribute('max', '10');
});

it('advances the page via the built-in button and keeps top/bottom in sync — zero page-level state', async () => {
  const user = userEvent.setup();
  render(
    <LwDataView
      aria-label='Uncontrolled pager'
      columns={columns}
      rows={rows}
      pagination={{ itemCount: 100 }}
    />,
  );

  await user.click(screen.getAllByRole('button', { name: 'Go to next page' })[0]);

  for (const input of screen.getAllByLabelText('Current page')) {
    expect(input).toHaveValue(2);
  }
});

it('toolbarSlot content is rendered inside the built-in toolbar', () => {
  render(
    <LwDataView
      aria-label='Slot table'
      columns={columns}
      rows={rows}
      search={{ value: '', onChange: jest.fn() }}
      pagination={paginationProps}
      toolbarSlot={<div data-ouia-component-id='middle-slot'>Filter chips here</div>}
    />,
  );

  expect(screen.getByTestId('middle-slot')).toBeInTheDocument();
});

// ─── Sort ────────────────────────────────────────────────────────────────────
// Sort is off by default (D27) — a column must opt in via `isSortable: true`.
// A half-working sort (client-side only, against a server-paginated dataset)
// silently produces wrong cross-page ordering, so the safe default is off.

it('skips sort injection for all columns by default', () => {
  render(<LwDataView aria-label='Unsortable table' columns={columns} rows={rows} />);

  // No column opted in — no sort buttons anywhere.
  expect(screen.queryAllByRole('button', { name: /Name|Status/i })).toHaveLength(0);
});

it('skips sort injection for columns with isSortable: false, same as omitting it', () => {
  const mixedColumns = [{ header: 'Name' }, { header: 'Status', props: { isSortable: false } }];

  render(<LwDataView aria-label='Unsortable table' columns={mixedColumns} rows={rows} />);

  expect(screen.queryAllByRole('button', { name: /Name|Status/i })).toHaveLength(0);
});

it('injects sort props only for columns with isSortable: true', () => {
  const mixedColumns = [{ header: 'Name', props: { isSortable: true } }, { header: 'Status' }];

  render(<LwDataView aria-label='Partial sort table' columns={mixedColumns} rows={rows} />);

  // Only "Name" opted in and gets a sort button; "Status" does not.
  expect(screen.getByRole('button', { name: /Name/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Status/i })).not.toBeInTheDocument();
});

it('calls onSortChange with columnIndex and direction when a column header is clicked', async () => {
  const user = userEvent.setup();
  const handleSort = jest.fn();
  const sortableColumn = [{ header: 'Name', props: { isSortable: true } }, { header: 'Status' }];

  render(
    <LwDataView
      aria-label='Clickable sort table'
      columns={sortableColumn}
      rows={rows}
      onSortChange={handleSort}
    />,
  );

  await user.click(screen.getByRole('button', { name: /Name/i }));
  expect(handleSort).toHaveBeenCalledWith(0, expect.stringMatching(/asc|desc/), undefined);
});

// ─── Content-based sort (D16) ──────────────────────────────────────────────────
// Sort is content, not business logic — clicking a header must actually reorder
// rows, with zero page involvement for anything already resident.

function getBodyRowFirstCellTexts() {
  const grid = screen.getByRole('grid');
  return within(grid)
    .getAllByRole('row')
    .slice(1) // drop the header row
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

const sortableColumns = [
  { header: 'Name', props: { isSortable: true } },
  { header: 'Score', props: { isSortable: true } },
];
const sortableRows = [
  [{ cell: 'Charlie' }, { cell: 9 }],
  [{ cell: 'Alice' }, { cell: 20 }],
  [{ cell: 'Bob' }, { cell: 3 }],
];

it('reorders rows by column content on header click', async () => {
  const user = userEvent.setup();
  render(
    <LwDataView
      aria-label='Sortable content table'
      columns={sortableColumns}
      rows={sortableRows}
    />,
  );

  await user.click(screen.getByRole('button', { name: 'Name' }));

  expect(getBodyRowFirstCellTexts()).toEqual(['Alice', 'Bob', 'Charlie']);
});

it('reverses order on a second click of the same column', async () => {
  const user = userEvent.setup();
  render(
    <LwDataView
      aria-label='Sortable content table'
      columns={sortableColumns}
      rows={sortableRows}
    />,
  );

  const nameButton = screen.getByRole('button', { name: 'Name' });
  await user.click(nameButton);
  await user.click(nameButton);

  expect(getBodyRowFirstCellTexts()).toEqual(['Charlie', 'Bob', 'Alice']);
});

it('sorts numeric cell content numerically, not lexicographically', async () => {
  const user = userEvent.setup();
  const numericRows = [
    [{ cell: 'Row A' }, { cell: 10 }],
    [{ cell: 'Row B' }, { cell: 9 }],
  ];
  render(
    <LwDataView aria-label='Numeric sort table' columns={sortableColumns} rows={numericRows} />,
  );

  await user.click(screen.getByRole('button', { name: 'Score' }));

  // A lexicographic compare would put '10' before '9' — numeric compare must not.
  expect(getBodyRowFirstCellTexts()).toEqual(['Row B', 'Row A']);
});

it('renders rows in the given order when the caller sorts via onSortChange', async () => {
  const user = userEvent.setup();
  const handleSort = jest.fn();
  // Already ordered by the caller (e.g. the API) — not the order a content sort would pick.
  const callerSortedRows = [
    [{ cell: 'Charlie', props: { sortValue: 3 } }, { cell: 9 }],
    [{ cell: 'Alice', props: { sortValue: 1 } }, { cell: 20 }],
    [{ cell: 'Bob', props: { sortValue: 2 } }, { cell: 3 }],
  ];
  render(
    <LwDataView
      aria-label='Caller-sorted table'
      columns={sortableColumns}
      rows={callerSortedRows}
      onSortChange={handleSort}
    />,
  );

  const nameButton = screen.getByRole('button', { name: 'Name' });
  await user.click(nameButton);
  expect(handleSort).toHaveBeenLastCalledWith(0, 'asc', undefined);
  expect(getBodyRowFirstCellTexts()).toEqual(['Charlie', 'Alice', 'Bob']);
  expect(nameButton.closest('th')).toHaveAttribute('aria-sort', 'ascending');

  await user.click(screen.getByRole('button', { name: 'Score' }));
  expect(handleSort).toHaveBeenLastCalledWith(1, 'asc', undefined);
  expect(getBodyRowFirstCellTexts()).toEqual(['Charlie', 'Alice', 'Bob']);
});

it('sorts by an explicit sortValue when the rendered cell is not directly comparable', async () => {
  const user = userEvent.setup();
  const rankedColumns = [
    { header: 'Name', props: { isSortable: true } },
    { header: 'Severity', props: { isSortable: true } },
  ];
  const rankedRows = [
    [{ cell: 'Low issue' }, { cell: <span>Minor</span>, props: { sortValue: 3 } }],
    [{ cell: 'High issue' }, { cell: <span>Critical</span>, props: { sortValue: 0 } }],
    [{ cell: 'Mid issue' }, { cell: <span>Moderate</span>, props: { sortValue: 2 } }],
  ];
  render(<LwDataView aria-label='Ranked sort table' columns={rankedColumns} rows={rankedRows} />);

  await user.click(screen.getByRole('button', { name: 'Severity' }));

  // Alphabetical compare of the labels would read Critical, Minor, Moderate — wrong.
  // sortValue (rank) must win: Critical(0), Moderate(2), Minor(3).
  expect(getBodyRowFirstCellTexts()).toEqual(['High issue', 'Mid issue', 'Low issue']);
});

// ─── Panel state consolidation ────────────────────────────────────────────────

it('derives drawer expanded state and close handler from panelToggle', async () => {
  const user = userEvent.setup();
  const handleToggle = jest.fn();

  const { container } = render(
    <LwDataView
      aria-label='Consolidated panel'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Panel body</div>}
      panelToggle={{ isExpanded: true, onToggle: handleToggle }}
    />,
  );

  // Expanded state comes from panelToggle.isExpanded — no isPanelExpanded needed.
  expect(container.querySelector('.pf-v6-c-drawer')).toHaveClass('pf-m-expanded');

  // Close button calls panelToggle.onToggle — no onPanelClose needed.
  const closeButton = screen.getByRole('button', { name: 'Close drawer panel' });
  await user.click(closeButton);
  expect(handleToggle).toHaveBeenCalledTimes(1);
});

// ─── Uncontrolled panel-expanded, breakpoint-owned (D15) ──────────────────────
// A page should never need to decide whether the panel starts open — that's
// presentational, and the assembly owns it unless the page explicitly takes
// control via panelToggle.isExpanded / isPanelExpanded.

it('defaults the panel collapsed when uncontrolled and below the inline breakpoint', () => {
  // At lg, below the default inline threshold ('2xl') → uncontrolled default is collapsed.
  render(
    <LwDataView
      aria-label='Uncontrolled panel'
      columns={columns}
      rows={rows}
      panel={<div>Panel body</div>}
      panelToggle={{}}
    />,
  );

  expect(screen.queryByText('Panel body')).not.toBeInTheDocument();
});

it('toggles the uncontrolled panel open/closed via the built-in toggle button — no page state required', async () => {
  const user = userEvent.setup();

  const { container } = render(
    <LwDataView
      aria-label='Uncontrolled panel'
      columns={columns}
      rows={rows}
      responsive={INLINE}
      panel={<div>Panel body</div>}
      panelToggle={{}}
    />,
  );

  // Inline, so it starts open.
  const drawer = container.querySelector('.pf-v6-c-drawer')!;
  expect(drawer).toHaveClass('pf-m-expanded');

  await user.click(screen.getByRole('button', { name: 'Toggle filters' }));
  expect(drawer).not.toHaveClass('pf-m-expanded');

  await user.click(screen.getByRole('button', { name: 'Toggle filters' }));
  expect(drawer).toHaveClass('pf-m-expanded');
});

it('defaults the panel open when uncontrolled and the panel sits inline', () => {
  const { container } = render(
    <LwDataView
      aria-label='Inline panel'
      columns={columns}
      rows={rows}
      panel={<div>Panel body</div>}
      panelToggle={{}}
      responsive={INLINE}
    />,
  );

  expect(container.querySelector('.pf-v6-c-drawer')).toHaveClass('pf-m-expanded');
});

// ─── isLoading prop (state derivation) ───────────────────────────────────────

it('derives loading state from isLoading=true — shows skeleton, hides toolbar', () => {
  render(
    <LwDataView
      aria-label='Loading table'
      columns={columns}
      rows={[]}
      isLoading
      search={{ value: '', onChange: jest.fn(), placeholder: 'Search' }}
      pagination={paginationProps}
    />,
  );

  // Skeleton rows rendered — sized to paginationProps.perPage (20)
  const bodyRows = document.querySelectorAll('tbody tr');
  expect(bodyRows.length).toBe(paginationProps.perPage);

  // Toolbar hidden during loading
  expect(screen.queryByPlaceholderText('Search')).not.toBeInTheDocument();
});

it('keeps the search box while loading when the user has typed a search', () => {
  render(
    <LwDataView
      aria-label='Searching table'
      columns={columns}
      rows={[]}
      isLoading
      search={{ value: 'log4j', onChange: jest.fn(), placeholder: 'Search' }}
      pagination={paginationProps}
    />,
  );

  expect(screen.getByPlaceholderText('Search')).toHaveValue('log4j');
  expect(document.querySelectorAll('tbody tr').length).toBe(paginationProps.perPage);
});

it('derives empty state from isLoading=false + empty rows', () => {
  render(
    <LwDataView
      aria-label='Empty table'
      columns={columns}
      rows={[]}
      isLoading={false}
      emptyState={{ titleText: 'Nothing here', hasActiveFilters: true }}
    />,
  );

  expect(screen.getByText('Nothing here')).toBeInTheDocument();
});

it('renders rows normally when isLoading=false and rows are non-empty', () => {
  render(<LwDataView aria-label='Normal table' columns={columns} rows={rows} isLoading={false} />);

  expect(screen.getByText('Row one')).toBeInTheDocument();
  expect(screen.queryByText('No results found')).not.toBeInTheDocument();
});

it('explicit activeState overrides isLoading derivation (backward compat)', () => {
  // Caller passes isLoading but also provides explicit activeState=loading;
  // explicit always wins — used by callers using useTableActiveState hooks.
  render(
    <LwDataView
      aria-label='Explicit state table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.loading}
    />,
  );

  const bodyRows = document.querySelectorAll('tbody tr');
  expect(bodyRows.length).toBe(5);
});

// ─── Default loading skeleton ─────────────────────────────────────────────────

it('caller bodyStates[loading] overrides the default skeleton', () => {
  render(
    <LwDataView
      aria-label='Custom loading table'
      columns={columns}
      rows={[]}
      isLoading
      bodyStates={{
        [DataViewState.loading]: (
          <tbody>
            <tr>
              <td>Custom loading…</td>
            </tr>
          </tbody>
        ),
      }}
    />,
  );

  expect(screen.getByText('Custom loading…')).toBeInTheDocument();
});

// ─── True empty vs filtered-to-zero ──────────────────────────────────────────
// Zero rows with nothing to clear is real "no data": filtering chrome (toolbar +
// panel) is hidden. `emptyState.hasActiveFilters` / a non-empty `search.value`
// signal active filters, which keeps the chrome so the user can recover.

const filterChrome = {
  search: { value: '', onChange: jest.fn(), placeholder: 'Filter rows', ariaLabel: 'Filter rows' },
  panelToggle: {},
  panel: <div>Panel body</div>,
};

it('hides the toolbar and panel when there are no rows and no active filters', () => {
  const { container } = render(
    <LwDataView
      aria-label='True empty table'
      columns={columns}
      rows={[]}
      emptyState={{ noData: { titleText: 'No submissions yet' } }}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No submissions yet')).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Filter rows' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Toggle filters' })).not.toBeInTheDocument();
  expect(container.querySelector('.pf-v6-c-toolbar')).not.toBeInTheDocument();
  expect(screen.queryByText('Panel body')).not.toBeInTheDocument();
  expect(container.querySelector('.pf-v6-c-drawer')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
});

it('keeps the toolbar and headers when the current page is empty but results exist (pagination.itemCount > 0)', () => {
  render(
    <LwDataView
      aria-label='Stale page table'
      columns={columns}
      rows={[]}
      activeState={DataViewState.empty}
      pagination={{ ...paginationProps, page: 3, itemCount: 40 }}
      {...filterChrome}
    />,
  );

  expect(screen.getByRole('grid', { name: 'Stale page table' })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Filter rows' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Toggle filters' })).toBeInTheDocument();
});

it('keeps the toolbar and panel when zero rows are caused by active filters (onClearFilters)', async () => {
  const onClearFilters = jest.fn();
  render(
    <LwDataView
      aria-label='Filtered empty table'
      columns={columns}
      rows={[]}
      emptyState={{ titleText: 'No results match', hasActiveFilters: true, onClearFilters }}
      {...filterChrome}
    />,
  );

  expect(screen.getByRole('textbox', { name: 'Filter rows' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Toggle filters' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(onClearFilters).toHaveBeenCalledTimes(1);
});

it('keeps the toolbar when zero rows follow a non-empty search value', () => {
  render(
    <LwDataView
      aria-label='Searched empty table'
      columns={columns}
      rows={[]}
      {...filterChrome}
      search={{ ...filterChrome.search, value: 'nothing-matches' }}
    />,
  );

  expect(screen.getByRole('textbox', { name: 'Filter rows' })).toBeInTheDocument();
});

it('keeps the chrome when hasActiveFilters is set even without onClearFilters', () => {
  render(
    <LwDataView
      aria-label='Has active filters table'
      columns={columns}
      rows={[]}
      emptyState={{ titleText: 'No results match', hasActiveFilters: true }}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No results match')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Filter rows' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Toggle filters' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
});

it('treats hasActiveFilters: false as true empty even when onClearFilters is supplied', () => {
  render(
    <LwDataView
      aria-label='Inactive filters table'
      columns={columns}
      rows={[]}
      emptyState={{
        titleText: 'No results match',
        hasActiveFilters: false,
        onClearFilters: jest.fn(),
      }}
      {...filterChrome}
    />,
  );

  expect(screen.queryByRole('textbox', { name: 'Filter rows' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
});

it('uses noData copy for true empty and titleText/bodyText for filtered-to-zero', () => {
  const emptyState = {
    titleText: 'No results match',
    bodyText: 'Reset filters to show more results.',
    noData: { titleText: 'No submissions yet', bodyText: 'Nothing submitted.' },
  };
  const { rerender } = render(
    <LwDataView
      aria-label='Copy table'
      columns={columns}
      rows={[]}
      emptyState={emptyState}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No submissions yet')).toBeInTheDocument();
  expect(screen.getByText('Nothing submitted.')).toBeInTheDocument();
  expect(screen.queryByText('No results match')).not.toBeInTheDocument();

  rerender(
    <LwDataView
      aria-label='Copy table'
      columns={columns}
      rows={[]}
      emptyState={{ ...emptyState, hasActiveFilters: true }}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No results match')).toBeInTheDocument();
  expect(screen.getByText('Reset filters to show more results.')).toBeInTheDocument();
  expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
});

it('never classifies placeholder rows as true empty and keeps the toolbar mounted', () => {
  render(
    <LwDataView
      aria-label='Placeholder table'
      columns={columns}
      rows={[]}
      isPlaceholderData
      emptyState={{
        titleText: 'No results match',
        noData: { titleText: 'No submissions yet' },
      }}
      {...filterChrome}
    />,
  );

  expect(screen.getByRole('textbox', { name: 'Filter rows' })).toBeInTheDocument();
  expect(screen.getByText('No results match')).toBeInTheDocument();
  expect(screen.queryByText('No submissions yet')).not.toBeInTheDocument();
});

it('renders the noData icon and interior as a sibling of the table, true empty only', () => {
  const emptyState = {
    titleText: 'No results match',
    noData: {
      titleText: 'Members only',
      icon: LockIcon,
      children: (
        <EmptyStateFooter>
          <a href='/join'>Join</a>
        </EmptyStateFooter>
      ),
    },
  };
  const { container, rerender } = render(
    <LwDataView aria-label='Status table' columns={columns} rows={[]} emptyState={emptyState} />,
  );

  expect(screen.getByRole('heading', { name: 'Members only' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Join' })).toBeInTheDocument();
  expect(container.querySelector('.pf-v6-c-empty-state__icon')).toBeInTheDocument();
  expect(screen.queryByRole('grid')).not.toBeInTheDocument();

  // Filtered-to-zero keeps the standard presentation — the interior is true-empty only.
  rerender(
    <LwDataView
      aria-label='Status table'
      columns={columns}
      rows={[]}
      emptyState={{ ...emptyState, hasActiveFilters: true }}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No results match')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Join' })).not.toBeInTheDocument();
});

it('does not borrow filtered-to-zero copy in true empty when noData is omitted', () => {
  render(
    <LwDataView
      aria-label='No fallback table'
      columns={columns}
      rows={[]}
      emptyState={{
        titleText: 'No results match',
        bodyText: 'Reset filters to show more results.',
        hasActiveFilters: false,
        onClearFilters: jest.fn(),
      }}
      {...filterChrome}
    />,
  );

  expect(screen.getByText('No results found')).toBeInTheDocument();
  expect(screen.queryByText('No results match')).not.toBeInTheDocument();
  expect(screen.queryByText(/Reset filters to show more results/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
});

describe('focus when the toolbar unmounts into true empty', () => {
  const filtered = {
    titleText: 'No results match',
    hasActiveFilters: true,
    onClearFilters: jest.fn(),
    noData: { titleText: 'No submissions yet' },
  } as const;
  const settled = { ...filtered, hasActiveFilters: false };

  it('moves focus to the empty state when the focused Reset button disappears', () => {
    const { rerender } = render(
      <LwDataView
        aria-label='Focus table'
        columns={columns}
        rows={[]}
        emptyState={filtered}
        {...filterChrome}
      />,
    );
    const reset = screen.getByRole('button', { name: 'Reset filters' });
    reset.focus();
    expect(reset).toHaveFocus();

    rerender(
      <LwDataView
        aria-label='Focus table'
        columns={columns}
        rows={[]}
        emptyState={settled}
        {...filterChrome}
      />,
    );

    expect(screen.getByText('No submissions yet').closest('.pf-v6-c-empty-state')).toHaveFocus();
  });

  it('does not take focus when the first render is already true empty', () => {
    render(
      <LwDataView
        aria-label='Focus table'
        columns={columns}
        rows={[]}
        emptyState={settled}
        {...filterChrome}
      />,
    );

    expect(document.body).toHaveFocus();
  });

  it('does not steal focus that is already somewhere else', () => {
    const { rerender } = render(
      <>
        <button type='button'>Elsewhere</button>
        <LwDataView
          aria-label='Focus table'
          columns={columns}
          rows={[]}
          emptyState={filtered}
          {...filterChrome}
        />
      </>,
    );
    screen.getByRole('button', { name: 'Elsewhere' }).focus();

    rerender(
      <>
        <button type='button'>Elsewhere</button>
        <LwDataView
          aria-label='Focus table'
          columns={columns}
          rows={[]}
          emptyState={settled}
          {...filterChrome}
        />
      </>,
    );

    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });
});

// ─── Resident paging ───────────────────────────────────────────────────────────

const residentRows = ['delta', 'bravo', 'charlie', 'alpha'].map((name) => [
  { cell: name },
  { cell: 'OK' },
]);

it('sorts across every resident row before slicing the requested page', async () => {
  const user = userEvent.setup();
  render(
    <LwDataView
      aria-label='Resident table'
      columns={columns.map((column) => ({ ...column, props: { isSortable: true } }))}
      rows={residentRows}
      isResident
      pagination={{ perPage: 2 }}
    />,
  );
  const table = screen.getByRole('grid', { name: 'Resident table' });
  const names = () =>
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent);

  expect(names()).toEqual(['delta', 'bravo']);

  await user.click(within(within(table).getAllByRole('columnheader')[0]).getByRole('button'));

  // Sorting a pre-sliced page would leave 'bravo'/'delta' here; sorting the
  // whole set first puts the globally smallest two on page one.
  expect(names()).toEqual(['alpha', 'bravo']);
});

it('clears the sort when the column set changes, so a stale index sorts nothing', async () => {
  const user = userEvent.setup();
  const sortable = columns.map((column, index) => ({
    ...column,
    key: `c${index}`,
    props: { isSortable: true },
  }));
  const { rerender } = render(
    <LwDataView aria-label='Sort reset' columns={sortable} rows={residentRows} isResident />,
  );
  const table = screen.getByRole('grid', { name: 'Sort reset' });
  const firstNames = () =>
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent);

  await user.click(within(within(table).getAllByRole('columnheader')[0]).getByRole('button'));
  expect(firstNames()).toEqual(['alpha', 'bravo', 'charlie', 'delta']);

  // Same headers, different keys: a new column set. Rows return to their given order.
  rerender(
    <LwDataView
      aria-label='Sort reset'
      columns={sortable.map((column) => ({ ...column, key: `${column.key}-next` }))}
      rows={residentRows}
      isResident
    />,
  );
  expect(firstNames()).toEqual(['delta', 'bravo', 'charlie', 'alpha']);
});

it('derives pagination itemCount from the full resident set', () => {
  render(
    <LwDataView
      aria-label='Resident count'
      columns={columns.map((column) => ({ ...column, props: { isSortable: true } }))}
      rows={residentRows}
      isResident
      pagination={{ perPage: 2 }}
    />,
  );

  // 4 resident rows at perPage 2 — two pages, with no itemCount from the caller.
  expect(screen.getAllByLabelText('Current page')[0]).toHaveAttribute('max', '2');
});

it('clamps an uncontrolled page back into range when resident results shrink', async () => {
  const user = userEvent.setup();
  const props = {
    'aria-label': 'Shrinking resident table',
    columns,
    isResident: true,
    pagination: { perPage: 2 },
  };
  const { rerender } = render(<LwDataView {...props} rows={residentRows} />);
  await user.click(screen.getAllByLabelText('Go to next page')[0]);
  const table = screen.getByRole('grid', { name: 'Shrinking resident table' });
  expect(within(table).getByText('charlie')).toBeInTheDocument();

  rerender(<LwDataView {...props} rows={residentRows.slice(0, 1)} />);

  // The assembly owns the uncontrolled page — snap it back into range so a
  // shrunk resident set doesn't render a blank table. One row left: one page, no pager.
  expect(within(table).getByText('delta')).toBeInTheDocument();
  expect(screen.queryByLabelText('Current page')).not.toBeInTheDocument();
});

it('leaves a controlled page as the caller set it when resident results shrink', () => {
  const props = {
    'aria-label': 'Controlled resident table',
    columns,
    isResident: true,
    pagination: { perPage: 2, page: 2 },
  };
  const { rerender } = render(<LwDataView {...props} rows={residentRows} />);
  const table = screen.getByRole('grid', { name: 'Controlled resident table' });
  expect(within(table).getByText('charlie')).toBeInTheDocument();

  rerender(<LwDataView {...props} rows={residentRows.slice(0, 1)} />);

  // A controlled page belongs to the caller — the assembly must NOT snap it to 1
  // (that would desync the caller's state without an onSetPage call). Page 2 is
  // now out of range, so the slice is empty; the caller resets its own page on
  // filter change, as Beacon does. Header row only, and page-1 content ('delta')
  // is not silently shown.
  expect(within(table).queryByText('delta')).not.toBeInTheDocument();
  expect(within(table).queryByText('charlie')).not.toBeInTheDocument();
  expect(within(table).getAllByRole('row')).toHaveLength(1);
});

it('keeps owning the page when the caller observes page changes', async () => {
  const user = userEvent.setup();
  const onSetPage = jest.fn();
  render(
    <LwDataView
      aria-label='Observed page'
      columns={columns}
      rows={residentRows}
      isResident
      pagination={{ perPage: 2, onSetPage }}
    />,
  );
  await user.click(screen.getAllByLabelText('Go to next page')[0]);

  // The caller saw the change, and the uncontrolled page still moved.
  expect(onSetPage.mock.calls[0][1]).toBe(2);
  const table = screen.getByRole('grid', { name: 'Observed page' });
  expect(within(table).getByText('charlie')).toBeInTheDocument();
});

it('resets an uncontrolled page when a caller-controlled perPage changes', async () => {
  const user = userEvent.setup();
  const Persisted = () => {
    const [perPage, setPerPage] = useState(2);
    return (
      <LwDataView
        aria-label='Persisted perPage'
        columns={columns}
        rows={residentRows}
        isResident
        pagination={{ perPage, onPerPageSelect: (_event, next) => setPerPage(next) }}
      />
    );
  };
  render(<Persisted />);
  await user.click(screen.getAllByLabelText('Go to next page')[0]);
  const table = screen.getByRole('grid', { name: 'Persisted perPage' });
  expect(within(table).getByText('charlie')).toBeInTheDocument();

  await user.click(screen.getAllByRole('button', { name: /3 - 4 of 4/ })[0]);
  await user.click(await screen.findByText('10 per page'));

  // A page that persists only perPage still gets PF's page reset — the assembly
  // owns the page it was never handed (page 2 at 10 per page would be empty).
  // All 4 rows now fit on one page, so the pager hides.
  expect(within(table).getAllByRole('row').slice(1)).toHaveLength(4);
  expect(screen.queryByLabelText('Current page')).not.toBeInTheDocument();
});

it('sorts resident records on their values across the whole set, then builds the page', async () => {
  const user = userEvent.setup();
  const records = [
    { id: '1', name: 'delta', count: 1200 },
    { id: '2', name: 'bravo', count: 9 },
    { id: '3', name: 'charlie', count: 30 },
    { id: '4', name: 'alpha', count: 200 },
  ];
  render(
    <LwDataView
      aria-label='Resident records'
      columns={[
        { key: 'name', header: 'Name' },
        { key: 'count', header: 'Count', cell: { type: 'number' }, props: { isSortable: true } },
      ]}
      items={records}
      isResident
      pagination={{ perPage: 2 }}
    />,
  );
  const table = screen.getByRole('grid', { name: 'Resident records' });
  const names = () =>
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent);

  // Only the page is built: two rows, in the order given.
  expect(names()).toEqual(['delta', 'bravo']);

  await user.click(within(screen.getByRole('columnheader', { name: 'Count' })).getByRole('button'));

  // Numeric order on the raw value (9 < 30 < 200 < 1,200), not the formatted text.
  expect(names()).toEqual(['bravo', 'charlie']);
  await user.click(screen.getAllByLabelText('Go to next page')[0]);
  expect(names()).toEqual(['alpha', 'delta']);
});

it('leaves rows untouched when they are a single server page', () => {
  render(
    <LwDataView
      aria-label='Server paged'
      columns={columns.map((column) => ({ ...column, props: { isSortable: true } }))}
      rows={residentRows}
      pagination={{ itemCount: 97, perPage: 2 }}
    />,
  );
  const table = screen.getByRole('grid', { name: 'Server paged' });

  expect(within(table).getAllByRole('row').slice(1)).toHaveLength(4);
  // The caller's itemCount stands — 97 items at perPage 2 is 49 pages.
  expect(screen.getAllByLabelText('Current page')[0]).toHaveAttribute('max', '49');
});

describe('record cells: links, icons, numbers, toggles (LWLP-6223)', () => {
  const repositories = [
    {
      id: 'r1',
      name: 'Java Validated',
      description: 'Artifacts rebuilt from source',
      ecosystem: 'maven',
      connect: 'Connect',
      connectLabel: 'Connect to Java Validated',
      packages: 12345,
      alerts: true,
      alertsLabel: 'Email alerts for Java Validated',
    },
    {
      id: 'r2',
      name: 'npm Remediated',
      description: 'Backported fixes',
      ecosystem: 'npm',
      preview: 'techPreview',
      previewPopover: { hasHeader: 'Technology Preview repository', hasBody: 'Early access.' },
      connect: 'Connect',
      connectLabel: 'Connect to npm Remediated',
      packages: 7,
      alerts: undefined,
    },
  ];

  it('builds a link with icon, status label, popover and detail; reports the column key', async () => {
    const user = userEvent.setup();
    const onItemSelect = jest.fn();
    const { container } = render(
      <LwDataView
        aria-label='Repositories'
        columns={[
          {
            key: 'name',
            header: 'Repository',
            cell: {
              type: 'link',
              detail: 'description',
              status: 'preview',
              icon: 'ecosystem',
              popover: 'previewPopover',
            },
          },
        ]}
        items={repositories}
        onItemSelect={onItemSelect}
      />,
    );

    const link = screen.getByRole('button', { name: 'npm Remediated' });
    expect(link).toHaveClass('lw-c-data-view__link');
    // Navigation link: no disclosure / popup semantics.
    expect(link).not.toHaveAttribute('aria-expanded');
    expect(link).not.toHaveAttribute('aria-haspopup');
    expect(screen.getByText('Backported fixes')).toBeInTheDocument();
    expect(container.querySelectorAll('.lw-c-data-view__cell-icon')).toHaveLength(2);

    await user.click(screen.getByText('Technology Preview'));
    expect(await screen.findByText('Early access.')).toBeInTheDocument();

    await user.click(link);
    expect(onItemSelect).toHaveBeenCalledWith(repositories[1], 'name');
  });

  it('sets ARIA from what a link opens', () => {
    render(
      <LwDataView
        aria-label='Repositories'
        columns={[
          {
            key: 'name',
            header: 'Repository',
            cell: { type: 'link', label: 'name', opens: 'drawer' },
          },
          {
            key: 'connect',
            header: 'Connect',
            cell: { type: 'link', label: 'connectLabel', opens: 'dialog' },
          },
        ]}
        items={repositories}
        onItemSelect={jest.fn()}
        selectedItemId='r1'
      />,
    );

    expect(screen.getByRole('button', { name: 'Java Validated' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: 'npm Remediated' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Connect to Java Validated' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('requires an accessible-name field on links that open something', () => {
    // Compile-time contract: `opens` without `label` does not type-check.
    const column: LwDataViewTh = {
      key: 'connect',
      header: 'Connect',
      // @ts-expect-error — `opens: 'dialog'` requires `label`.
      cell: { type: 'link', opens: 'dialog' },
    };
    expect(column.cell).toEqual({ type: 'link', opens: 'dialog' });
  });

  it('formats number cells and sorts them numerically', async () => {
    const user = userEvent.setup();
    render(
      <LwDataView
        aria-label='Repositories'
        columns={[
          { key: 'name', header: 'Repository' },
          {
            key: 'packages',
            header: 'Packages',
            cell: { type: 'number' },
            props: { isSortable: true },
          },
        ]}
        items={repositories}
      />,
    );

    expect(screen.getByText('12,345')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Packages' }));
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('7')).toBeInTheDocument();
  });

  it('builds toggles: switch, skeleton while busy, dash when empty, onItemToggle with the key', async () => {
    const user = userEvent.setup();
    const onItemToggle = jest.fn();
    const columns: LwDataViewTh[] = [
      { key: 'name', header: 'Repository' },
      {
        key: 'alerts',
        header: 'Email alerts',
        cell: { control: { kind: 'switch', label: 'alertsLabel', busy: 'alertsBusy' } },
      },
    ];
    const { rerender, container } = render(
      <LwDataView
        aria-label='Repositories'
        columns={columns}
        items={repositories}
        onItemToggle={onItemToggle}
      />,
    );

    const alerts = screen.getByRole('switch', { name: 'Email alerts for Java Validated' });
    expect(alerts).toBeChecked();
    expect(within(screen.getAllByRole('row')[2]).getByText('—')).toBeInTheDocument();
    await user.click(alerts);
    expect(onItemToggle).toHaveBeenCalledWith(repositories[0], false, 'alerts');

    rerender(
      <LwDataView
        aria-label='Repositories'
        columns={columns}
        items={repositories.map((repository) => ({ ...repository, alertsBusy: true }))}
        onItemToggle={onItemToggle}
      />,
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.lw-c-data-view__switch-skeleton')).toHaveLength(2);
  });
});

describe('column help (D38)', () => {
  const helpItems = [{ id: '1', level: 'remediated', count: 3 }];

  it('renders PF header-help markup with a tooltip that mounts on hover', async () => {
    const user = userEvent.setup();
    render(
      <LwDataView
        aria-label='Help table'
        columns={[
          {
            key: 'level',
            header: 'Security level',
            cell: { type: 'statusLabel' },
            help: [{ term: 'Remediated', description: 'Backported fixes' }],
          },
          { key: 'count', header: 'Count', cell: { type: 'number' }, help: 'How many there are.' },
        ]}
        items={helpItems}
      />,
    );
    const header = screen.getByRole('columnheader', { name: /Security level/ });
    expect(header).toHaveClass('pf-m-help');
    // One line, never truncated: truncation inside the help grid hides the label.
    expect(header).toHaveClass('pf-m-nowrap');
    expect(header).not.toHaveClass('pf-m-truncate');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(
      within(header).getByRole('button', { name: 'More information about Security level' }),
    );
    const tooltip = await screen.findByRole('tooltip');
    expect(within(tooltip).getByText('Remediated')).toBeInTheDocument();
    expect(within(tooltip).getByText('Backported fixes')).toBeInTheDocument();
  });

  it('keeps the help button outside the sort button on a sortable column', () => {
    render(
      <LwDataView
        aria-label='Sortable help'
        columns={[
          {
            key: 'count',
            header: 'Count',
            cell: { type: 'number' },
            help: 'How many there are.',
            props: { isSortable: true },
          },
        ]}
        items={helpItems}
        isResident
      />,
    );
    const header = screen.getByRole('columnheader', { name: /Count/ });
    const help = within(header).getByRole('button', { name: 'More information about Count' });
    const sort = within(header).getByRole('button', { name: 'Count' });

    // Siblings, as PF lays them out — never a button inside a button.
    expect(sort).not.toContainElement(help);
    expect(help).not.toContainElement(sort);
  });
});

describe('control cells', () => {
  const records = [
    { id: 'a', name: 'Alpha', nameLabel: 'Connect to Alpha', alerts: true, pending: false },
    { id: 'b', name: 'Bravo', nameLabel: 'Connect to Bravo', alerts: false, pending: true },
    { id: 'c', name: 'Charlie', nameLabel: 'Connect to Charlie' },
  ];
  const controlColumns = (switchState: { isBusy?: boolean; isDisabled?: boolean } = {}) =>
    [
      { key: 'name', header: 'Name' },
      {
        key: 'connect',
        header: 'Connect',
        cell: { control: { kind: 'link', text: 'Connect', opens: 'dialog', label: 'nameLabel' } },
      },
      {
        key: 'alerts',
        header: 'Alerts',
        cell: {
          control: { kind: 'switch', label: 'nameLabel', disabled: 'pending', ...switchState },
        },
      },
    ] satisfies LwDataViewTh[];

  it('renders the column’s link text on every row, named by the record', async () => {
    const user = userEvent.setup();
    const onItemSelect = jest.fn();
    render(
      <LwDataView
        aria-label='Controls'
        columns={controlColumns()}
        items={records}
        onItemSelect={onItemSelect}
      />,
    );
    const links = screen.getAllByRole('button', { name: /^Connect to / });
    expect(links.map((link) => link.textContent)).toEqual(['Connect', 'Connect', 'Connect']);
    expect(links[0]).toHaveAttribute('aria-haspopup', 'dialog');

    await user.click(screen.getByRole('button', { name: 'Connect to Bravo' }));
    expect(onItemSelect).toHaveBeenCalledWith(records[1], 'connect');
  });

  it('switch: record value, per-row disabled, empty for rows without one', async () => {
    const user = userEvent.setup();
    const onItemToggle = jest.fn();
    render(
      <LwDataView
        aria-label='Controls'
        columns={controlColumns()}
        items={records}
        onItemToggle={onItemToggle}
      />,
    );
    const alpha = screen.getByRole('switch', { name: 'Connect to Alpha' });
    expect(alpha).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Connect to Bravo' })).toBeDisabled();
    expect(screen.getAllByRole('switch')).toHaveLength(2);

    await user.click(alpha);
    expect(onItemToggle).toHaveBeenCalledWith(records[0], false, 'alerts');
  });

  it('switch: column-wide busy and disabled', () => {
    const { rerender } = render(
      <LwDataView
        aria-label='Controls'
        columns={controlColumns({ isBusy: true })}
        items={records}
        onItemToggle={jest.fn()}
      />,
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();

    rerender(
      <LwDataView
        aria-label='Controls'
        columns={controlColumns({ isDisabled: true })}
        items={records}
        onItemToggle={jest.fn()}
      />,
    );
    expect(screen.getByRole('switch', { name: 'Connect to Alpha' })).toBeDisabled();
  });

  it('stacks an action under the value and detail: a default-size secondary button reporting its own key', async () => {
    const user = userEvent.setup();
    const onItemSelect = jest.fn();
    const { container } = render(
      <LwDataView
        aria-label='Actions'
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: {
              type: 'link',
              detail: 'name',
              action: { key: 'connect', kind: 'button', label: 'nameLabel', opens: 'dialog' },
            },
          },
        ]}
        items={records.slice(0, 1)}
        onItemSelect={onItemSelect}
      />,
    );

    const action = screen.getByRole('button', { name: 'Connect to Alpha' });
    expect(action.tagName).toBe('BUTTON');
    expect(action).toHaveAttribute('aria-haspopup', 'dialog');
    expect(action).toHaveClass('pf-v6-c-button', 'pf-m-secondary');
    expect(action).not.toHaveClass('pf-m-small');
    expect(action.closest('.pf-v6-c-label')).toBeNull();
    // Value, detail, action — one stack.
    expect(container.querySelector('.lw-c-data-view__cell-stack')?.children).toHaveLength(3);

    await user.click(action);
    expect(onItemSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'connect');
    await user.click(screen.getByRole('button', { name: 'Alpha' }));
    expect(onItemSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }), 'name');
  });

  it('leaves the action out when the row cannot be selected', () => {
    render(
      <LwDataView
        aria-label='No actions'
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: { action: { key: 'connect', kind: 'button', label: 'nameLabel' } },
          },
        ]}
        items={records.slice(0, 1)}
        onItemSelect={jest.fn()}
        isItemSelectable={() => false}
      />,
    );
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('requires an accessible-name field for an opening link and for a switch', () => {
    const columns: LwDataViewTh[] = [
      {
        key: 'x',
        header: 'X',
        cell: {
          // @ts-expect-error — opens a dialog without `label`
          control: { kind: 'link', text: 'Go', opens: 'dialog' },
        },
      },
      // @ts-expect-error — a switch without `label`
      { key: 'y', header: 'Y', cell: { control: { kind: 'switch' } } },
    ];
    expect(columns).toHaveLength(2);
  });
});

describe('column definitions registry', () => {
  const record = [{ id: '1', packages: 1200, versions: 30, securityLevel: 'remediated' }];

  it('builds a column from its registered name, keyed by that name', () => {
    render(
      <LwDataView aria-label='Registry' columns={['packages', 'securityLevel']} items={record} />,
    );

    expect(screen.getByRole('columnheader', { name: /Packages/ })).toHaveClass('pf-m-help');
    expect(screen.getByText('1,200')).toBeInTheDocument();
    expect(screen.getByText('Remediated')).toBeInTheDocument();
  });

  it('lets one use override a definition, merging props', () => {
    render(
      <LwDataView
        aria-label='Registry'
        columns={[{ use: 'versions', header: 'Releases', key: 'versions', props: { width: 20 } }]}
        items={record}
      />,
    );

    const header = screen.getByRole('columnheader', { name: /Releases/ });
    expect(header).toHaveClass('pf-m-width-20');
    expect(screen.getByText('30')).toBeInTheDocument();
  });

  it('merges a per-use value-cell override over the definition cell', () => {
    render(
      <LwDataView
        aria-label='Registry'
        columns={[{ use: 'securityLevel', cell: { detail: 'note' } }]}
        items={[{ id: '1', securityLevel: 'remediated', note: 'Since 2024' }]}
      />,
    );

    // Still the registered statusLabel cell, now with the per-use detail line.
    expect(screen.getByText('Remediated')).toBeInTheDocument();
    expect(screen.getByText('Since 2024')).toBeInTheDocument();
  });

  it('merges a control override over the definition control, and lets a value cell replace a control', () => {
    const control = { control: { kind: 'switch', label: 'name', disabled: 'pending' } } as const;

    expect(mergeCell(control, { control: { isBusy: true } })).toEqual({
      control: { kind: 'switch', label: 'name', disabled: 'pending', isBusy: true },
    });
    expect(mergeCell(control, { type: 'number' })).toEqual({ type: 'number' });
    expect(mergeCell({ type: 'statusLabel' }, undefined)).toEqual({ type: 'statusLabel' });
  });

  it('rejects names that are not registered', () => {
    // @ts-expect-error — not a registered column name
    const columns: LwDataViewColumn[] = ['pakages'];
    expect(columns).toHaveLength(1);
  });
});

describe('repository view additions: controlled sort, list and timestamp cells (LWLP-7918)', () => {
  const packages = [
    {
      id: 'p1',
      name: 'log4j-core',
      versions: [{ text: '2.17.1', copy: 'log4j-core==2.17.1' }, '2.17.0', '2.16.0'],
      releases: ['2.17.1-rh1', '2.17.0-rh2'],
      updated: '2026-12-01T10:00:00Z',
    },
    { id: 'p2', name: 'commons-text', versions: ['1.10.0'], releases: [], updated: '' },
  ];
  const columns: LwDataViewColumn[] = [
    { key: 'name', header: 'Package', props: { isSortable: true } },
    { key: 'versions', header: 'Version', cell: { type: 'list' } },
    { key: 'releases', header: 'Latest release', cell: { type: 'list' } },
    {
      key: 'updated',
      header: 'Last updated',
      cell: { type: 'timestamp' },
      props: { isSortable: true, defaultSortDirection: 'desc' },
    },
  ];

  it('shows a controlled sort by key and reports clicks with the key, without reordering', async () => {
    const user = userEvent.setup();
    const onSortChange = jest.fn();
    render(
      <LwDataView
        aria-label='Packages'
        columns={columns}
        items={packages}
        sort={{ key: 'updated', direction: 'desc' }}
        onSortChange={onSortChange}
      />,
    );

    const updatedHeader = screen.getByRole('columnheader', { name: /Last updated/ });
    expect(updatedHeader).toHaveAttribute('aria-sort', 'descending');

    await user.click(screen.getByRole('button', { name: 'Package' }));
    expect(onSortChange).toHaveBeenCalledWith(0, 'asc', 'name');
    // Still the caller's sort, and the caller's order.
    expect(updatedHeader).toHaveAttribute('aria-sort', 'descending');
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('log4j-core')).toBeInTheDocument();
  });

  it('uses a column’s defaultSortDirection on first click', async () => {
    const user = userEvent.setup();
    const onSortChange = jest.fn();
    render(
      <LwDataView
        aria-label='Packages'
        columns={columns}
        items={packages}
        sort={{ key: 'name', direction: 'asc' }}
        onSortChange={onSortChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Last updated' }));
    expect(onSortChange).toHaveBeenCalledWith(3, 'desc', 'updated');
  });

  it('lists the first entry with one toggle per row that expands every list cell', async () => {
    const user = userEvent.setup();
    render(<LwDataView aria-label='Packages' columns={columns} items={packages} />);

    const [first, second] = screen.getAllByRole('row').slice(1);
    expect(within(first).queryByText('2.17.0')).not.toBeInTheDocument();
    expect(within(first).queryByText('2.17.0-rh2')).not.toBeInTheDocument();
    // One toggle: in the first list cell with more than one entry.
    const toggle = within(first).getByRole('button', { name: '2 more' });
    expect(within(first).getAllByRole('button', { name: /more$/ })).toHaveLength(1);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(within(first).getByText('2.17.0')).toBeInTheDocument();
    expect(within(first).getByText('2.16.0')).toBeInTheDocument();
    expect(within(first).getByText('2.17.0-rh2')).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: 'hide' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // A single entry has no toggle; an empty list is a dash.
    expect(within(second).queryByRole('button', { name: /more$/ })).not.toBeInTheDocument();
    expect(within(second).getAllByText('—').length).toBeGreaterThan(0);
  });

  it('expands one row without re-rendering the others', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 5 }, (_, i) => ({
      ...packages[0],
      id: `p${i}`,
      name: `package-${i}`,
    }));
    // Timestamp cells render on every table render; the toggle must not reach them.
    const fromNow = jest.spyOn(dayjs.prototype, 'fromNow');
    render(<LwDataView aria-label='Packages' columns={columns} items={many} />);
    expect(fromNow).toHaveBeenCalledTimes(many.length);
    fromNow.mockClear();

    await user.click(within(screen.getAllByRole('row')[1]).getByRole('button', { name: '2 more' }));

    expect(within(screen.getAllByRole('row')[1]).getByText('2.16.0')).toBeInTheDocument();
    expect(within(screen.getAllByRole('row')[2]).queryByText('2.16.0')).not.toBeInTheDocument();
    expect(fromNow).not.toHaveBeenCalled();
    fromNow.mockRestore();
  });

  it('renders copy entries as copy labels', async () => {
    const user = userEvent.setup();
    render(<LwDataView aria-label='Packages' columns={columns} items={packages} />);

    // userEvent.setup() stubs the clipboard.
    await user.click(screen.getByRole('button', { name: '2.17.1' }));
    await expect(navigator.clipboard.readText()).resolves.toBe('log4j-core==2.17.1');
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('renders timestamps as relative time with the exact time in a deferred tooltip', () => {
    const { container } = render(
      <LwDataView aria-label='Packages' columns={columns} items={packages} />,
    );
    const time = container.querySelector('time.pf-v6-c-timestamp__text');
    expect(time).toHaveAttribute('dateTime', '2026-12-01T10:00:00.000Z');
    expect(time?.textContent).toMatch(/ago|in /);
    expect(time?.parentElement).toHaveAttribute('tabindex', '0');
    // No Popper until hover / focus.
    expect(document.querySelector('.pf-v6-c-tooltip')).not.toBeInTheDocument();
  });
});

describe('filter panel, error state and status counts (D50, LWLP-6224)', () => {
  const filterItems = [
    {
      id: 'kind',
      type: 'checkbox' as const,
      title: 'Kind',
      options: [
        { label: 'Library', value: 'library' },
        { label: 'Tool', value: 'tool' },
      ],
    },
  ];

  const FilteredTable = ({
    initial,
    initialSearch = '',
    count = 0,
    onChange,
  }: {
    initial: Record<string, string[]>;
    initialSearch?: string;
    count?: number;
    onChange?: (values: Record<string, unknown>) => void;
  }) => {
    const [values, setValues] = useState<Record<string, string[] | undefined>>(initial);
    const [search, setSearch] = useState(initialSearch);
    return (
      <LwDataView
        aria-label='Filtered table'
        columns={[{ key: 'name', header: 'Name' }]}
        items={Array.from({ length: count }, (_, index) => ({
          id: `${index}`,
          name: `Item ${index}`,
        }))}
        search={{ value: search, onChange: setSearch, placeholder: 'Search packages' }}
        filters={{
          items: filterItems,
          values,
          onChange: (next) => {
            onChange?.(next);
            setValues(next);
          },
        }}
        emptyState={{
          titleText: 'No matches',
          noData: { titleText: 'Nothing here' },
        }}
      />
    );
  };

  it('renders the catalog as the filter panel, opened from the toolbar toggle', async () => {
    const user = userEvent.setup();
    render(<FilteredTable initial={{ kind: [] }} count={2} />);

    // No PF attribute menu: the toolbar holds search and the panel toggle.
    expect(screen.queryByRole('button', { name: 'Kind' })).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Toggle filters' });
    if (toggle.getAttribute('aria-expanded') !== 'true') await user.click(toggle);

    const group = screen.getByRole('group', { name: 'Kind' });
    expect(within(group).getByRole('checkbox', { name: 'Library' })).not.toBeChecked();
    expect(within(group).getByRole('checkbox', { name: 'Tool' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Filters' })).toBeInTheDocument();
  });

  it('reports the complete next values when an option is toggled, and counts it in the head', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<FilteredTable initial={{ kind: ['tool'] }} count={2} onChange={onChange} />);
    const toggle = screen.getByRole('button', { name: 'Toggle filters' });
    if (toggle.getAttribute('aria-expanded') !== 'true') await user.click(toggle);

    expect(screen.getByRole('heading', { name: 'Filters (1)' })).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Library' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: ['tool', 'library'] });
    await user.click(screen.getByRole('checkbox', { name: 'Tool' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: ['library'] });

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: [] });
    expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
  });

  it('treats a checked option as an active filter: filtered empty state, Reset clears filters and search', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    render(<FilteredTable initial={{ kind: ['tool'] }} initialSearch='zzz' onChange={onChange} />);

    expect(screen.getByText('No matches')).toBeInTheDocument();
    // The toolbar stays so the user can recover.
    expect(screen.getByPlaceholderText('Search packages')).toHaveValue('zzz');

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: [] });
    // Nothing left to clear and no rows: true empty, no toolbar.
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Search packages')).not.toBeInTheDocument();
  });

  it('prefers a caller-composed panel over the generated one', () => {
    render(
      <LwDataView
        aria-label='Custom panel table'
        columns={[{ key: 'name', header: 'Name' }]}
        items={[{ id: 'a', name: 'A' }]}
        filters={{ items: filterItems, values: {}, onChange: jest.fn() }}
        panel={<p>Custom panel</p>}
        isPanelExpanded
      />,
    );
    expect(screen.getByText('Custom panel')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Kind' })).not.toBeInTheDocument();
  });

  it('shows the error state with its copy when isError is set', () => {
    render(
      <LwDataView
        aria-label='Failing table'
        columns={[{ key: 'name', header: 'Name' }]}
        items={[]}
        isLoading
        isError
        errorState={{ titleText: 'Unable to load packages' }}
      />,
    );

    expect(screen.getByText('Unable to load packages')).toBeInTheDocument();
    expect(
      screen.getByText('There was an error retrieving data. Check your connection and try again.'),
    ).toBeInTheDocument();
  });

  it('statusCounts: a glyph and count per non-zero status, in registry order, label in a tooltip', async () => {
    const user = userEvent.setup();
    render(
      <LwDataView
        aria-label='Counts table'
        columns={[{ key: 'fixes', header: 'Fixes', cell: { type: 'statusCounts' } }]}
        items={[
          { id: 'a', fixes: { low: 3, critical: 1, moderate: 0 } },
          { id: 'b', fixes: { critical: 0 } },
        ]}
      />,
    );

    const counts = screen.getAllByLabelText(/^(Critical|Low): \d+$/);
    expect(counts.map((node) => node.getAttribute('aria-label'))).toEqual([
      'Critical: 1',
      'Low: 3',
    ]);
    // All zero → empty value.
    const [, secondRow] = screen.getAllByRole('row').slice(1);
    expect(within(secondRow).getByText('—')).toBeInTheDocument();

    await user.hover(counts[0]);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Critical');
  });
});

describe('row actions and indicators (D52, LWLP-6225)', () => {
  const TrashGlyph = () => <svg data-ouia-component-id='trash-glyph' />;
  const actionColumns = (control: { isDisabled?: boolean } = {}) =>
    [
      { key: 'name', header: 'Name' },
      {
        key: 'delete',
        header: '',
        cell: {
          control: {
            kind: 'icon',
            icon: TrashGlyph,
            label: 'deleteLabel',
            opens: 'dialog',
            disabled: 'locked',
            ...control,
          },
        },
        props: { screenReaderText: 'Delete' },
      },
    ] satisfies LwDataViewTh[];
  const records = [
    { id: 'a', name: 'Alpha', deleteLabel: 'Delete Alpha' },
    { id: 'b', name: 'Bravo' },
    { id: 'c', name: 'Charlie', deleteLabel: 'Delete Charlie', locked: true },
  ];

  it('icon control: an icon-only plain button per row that offers it, reporting its key', async () => {
    const user = userEvent.setup();
    const onItemSelect = jest.fn();
    render(
      <LwDataView
        aria-label='Actions'
        columns={actionColumns()}
        items={records}
        onItemSelect={onItemSelect}
      />,
    );

    expect(screen.getByRole('columnheader', { name: 'Delete' })).toBeInTheDocument();
    const alpha = screen.getByRole('button', { name: 'Delete Alpha' });
    expect(alpha).toHaveClass('pf-m-plain');
    expect(alpha).toHaveAttribute('aria-haspopup', 'dialog');
    expect(within(alpha).getByTestId('trash-glyph')).toBeInTheDocument();
    // No label → no button, and no dash either.
    const bravoRow = screen.getByRole('row', { name: /Bravo/ });
    expect(within(bravoRow).queryByRole('button')).not.toBeInTheDocument();
    expect(within(bravoRow).queryByText('—')).not.toBeInTheDocument();
    // Per-row disabled.
    expect(screen.getByRole('button', { name: 'Delete Charlie' })).toBeDisabled();

    await user.click(alpha);
    expect(onItemSelect).toHaveBeenCalledWith(records[0], 'delete');
  });

  it('icon control: column-wide disabled', () => {
    render(
      <LwDataView
        aria-label='Actions'
        columns={actionColumns({ isDisabled: true })}
        items={records}
        onItemSelect={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Delete Alpha' })).toBeDisabled();
  });

  it('indicator: the status glyph after a timestamp, named by the record, its tooltip on hover', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <LwDataView
        aria-label='Indicators'
        columns={[
          {
            key: 'created',
            header: 'Created',
            cell: { type: 'timestamp', detail: 'createdBy', indicator: 'warning' },
          },
        ]}
        items={[
          {
            id: 'a',
            created: '2026-10-20T10:00:00Z',
            createdBy: 'by someone',
            warning: {
              status: 'retentionCritical',
              label: 'Becomes stale in 1 day',
              tooltip: 'Submit within 1 day.',
            },
          },
          { id: 'b', created: '2026-10-21T10:00:00Z' },
        ]}
      />,
    );

    const indicator = screen.getByRole('button', { name: 'Becomes stale in 1 day' });
    const cell = indicator.closest('td');
    expect(cell).toContainElement(container.querySelector('time'));
    expect(cell).toHaveTextContent('by someone');
    expect(indicator.querySelector('svg')).toHaveStyle({
      color: 'var(--pf-t--global--icon--color--status--danger--default)',
    });
    expect(screen.getAllByRole('button')).toHaveLength(1);

    await user.hover(indicator);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Submit within 1 day.');
  });
});
