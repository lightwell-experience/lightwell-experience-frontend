import {
  Fragment,
  useId,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useLayoutEffect,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  DataView,
  DataViewState,
  type DataViewProps,
} from '@patternfly/react-data-view/dist/dynamic/DataView';
import {
  DataViewTable,
  isDataViewTrObject,
  isDataViewTdObject,
  type DataViewTh,
  type DataViewTr,
  type DataViewTd,
} from '@patternfly/react-data-view/dist/dynamic/DataViewTable';
import type { DataViewTableBasicProps } from '@patternfly/react-data-view/dist/dynamic/DataViewTableBasic';
import {
  CardBody,
  CardHeader,
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
  EmptyStateVariant,
  type DrawerPanelContentProps,
} from '@patternfly/react-core';
import {
  OuterScrollContainer,
  InnerScrollContainer,
  type TdProps,
  type TrProps,
} from '@patternfly/react-table';
import SearchIcon from '@patternfly/react-icons/dist/esm/icons/search-icon';
import {
  SkeletonTableBody,
  type ColumnManagementModalColumn,
} from '@patternfly/react-component-groups';
import ColumnManagementModal from '@patternfly/react-component-groups/dist/dynamic/ColumnManagementModal';

import {
  getLwDataViewDefaults,
  isBreakpointAtLeast,
  getLwDataViewColumn,
  mergeClassNames,
  type LwDataViewColumnName,
  mergeComponentProps,
} from '../../components.config';
import { useLwBreakpoint } from '../../../hooks/useLwBreakpoint';
import { LwButton } from '../../primitives/button/button';
import { LwCard } from '../../primitives/card/card';
import { LwDrawer, type LwDrawerResponsiveConfig } from '../../primitives/drawer/drawer';
import { LwEmptyState } from '../../primitives/empty-state/empty-state';
import { LwErrorState } from '../../primitives/error-state/error-state';
import {
  LwDataViewToolbar,
  type LwDataViewSearchProps,
  type LwDataViewPaginationProps,
  type LwDataViewPanelToggleProps,
} from './data-view-toolbar/data-view-toolbar';
import { DataViewInternalContext } from './data-view-context';
import {
  LwDataViewFilterPanel,
  LwDataViewFilterPanelHead,
  clearedFilterValues,
  countActiveFilterValues,
  type LwDataViewFiltersConfig,
} from './data-view-filters';
import {
  buildItemRows,
  createDataViewExpansion,
  resolveColumns,
  sortValueOf,
  withColumnHelp,
  type LwDataViewCell,
  type LwDataViewControl,
  type LwDataViewItemSelect,
  type LwDataViewItem,
  type LwDataViewTh,
  type LwDataViewValueCell,
} from './data-view-cells';

export type { LwDataViewTh };
import './data-view.css';

/** First of PF Pagination's default per-page options (10 / 20 / 50 / 100); the kit never overrides them. */
const PF_SMALLEST_PER_PAGE_OPTION = 10;

// ─── Public types ─────────────────────────────────────────────────────────────

/**
 * A column in `columns`: a registered definition by name (`'packages'` — the record
 * holds the value under the same key), a definition with per-use overrides
 * (`{ use: 'packages', help: '…' }`), or a full column.
 */
export type LwDataViewColumn = LwDataViewColumnName | LwDataViewColumnUse | LwDataViewTh;

/**
 * Per-use cell override: value-cell fields merge over the definition's cell; a
 * `control` override merges over the definition's control (e.g. page-wide `isBusy`).
 */
export type LwDataViewCellOverride =
  Partial<LwDataViewValueCell> | { control: Partial<LwDataViewControl> };

/** A registered definition plus per-use overrides. `key` defaults to the name. */
export type LwDataViewColumnUse = {
  use: LwDataViewColumnName;
  cell?: LwDataViewCellOverride;
} & Partial<Pick<LwDataViewTh, 'key' | 'header' | 'help' | 'isShown' | 'isSticky' | 'props'>>;

export function mergeCell(
  base: LwDataViewCell | undefined,
  override: LwDataViewCellOverride | undefined,
): LwDataViewCell | undefined {
  if (!override) return base;
  if (override.control) {
    return { control: { ...base?.control, ...override.control } as LwDataViewControl };
  }
  return { ...(base?.control ? {} : base), ...override } as LwDataViewCell;
}

/** Columns as full `LwDataViewTh`s — names and uses resolved against the registry. */
export function expandColumns(columns: LwDataViewColumn[]): LwDataViewTh[] {
  return columns.map((column) => {
    if (typeof column === 'string') return { key: column, ...getLwDataViewColumn(column) };
    if (!('use' in column)) return column;
    const { use, props, cell, ...overrides } = column;
    const definition: LwDataViewTh = getLwDataViewColumn(use);
    return {
      key: use,
      ...definition,
      ...overrides,
      cell: mergeCell(definition.cell, cell),
      props: { ...definition.props, ...props },
    };
  });
}

/**
 * `LwDataView` cell definition (rows mode) — PF `DataViewTd` plus a Lightwell-owned
 * `sortValue` for content-based sort (D16). Omit `sortValue` and a string/number
 * `cell` sorts as-is; provide it when the rendered cell isn't directly comparable
 * (e.g. a `<Label>`) or display order differs from a string compare (severity rank).
 */
export type LwDataViewTd =
  | ReactNode
  | {
      cell: ReactNode;
      props?: TdProps & {
        sortValue?: string | number;
      };
    };

/** `LwDataView` row definition — `LwDataViewTd[]` cells, same shape as PF's `DataViewTr`. */
export type LwDataViewTr =
  | LwDataViewTd[]
  | {
      row: LwDataViewTd[];
      id?: string;
      props?: TrProps;
    };

/**
 * Default empty-state configuration for `LwDataView`. When `activeState` is
 * `DataViewState.empty` and no `bodyStates[DataViewState.empty]` override is
 * provided, `LwDataView` renders `LwEmptyState` below the table headers (outside
 * the horizontal scroll container) using these values.
 *
 * For a fully custom empty-state body, use `bodyStates[DataViewState.empty]`
 * directly (that path renders in-table and overrides this config entirely).
 */
export type LwDataViewEmptyStateConfig = {
  /** Title text for the filtered-to-zero state. Defaults to `'No results found'`. */
  titleText?: string;
  /** Description text for the filtered-to-zero state. Omit for no body. */
  bodyText?: string;
  /**
   * Copy for the true-empty state (no rows and nothing to clear). Never falls
   * back to the filtered-to-zero `titleText` / `bodyText` (that copy tells the
   * user to reset filters); an omitted `titleText` is `'No results found'` and
   * an omitted `bodyText` renders no body.
   */
  noData?: {
    titleText?: string;
    bodyText?: string;
    /** Icon for the true-empty state. Defaults to the search icon. */
    icon?: ComponentType;
    /**
     * Interior for the true-empty state (PF `EmptyStateBody` / `EmptyStateFooter`, composed
     * by the page, e.g. a members-only message with its links). Replaces `bodyText`.
     */
    children?: ReactNode;
  };
} & (
  | {
      /**
       * Renders a "Reset filters" primary button in the filtered-to-zero state.
       * Never rendered in true empty (there is nothing to reset). Supplying it
       * requires stating `hasActiveFilters` explicitly, so true empty can never
       * be silently unreachable.
       */
      onClearFilters: () => void;
      /**
       * Whether any caller-owned filter is active (e.g. checkbox filters in the
       * `panel`) — a fact about the page's filter state, not an empty-state
       * decision. `LwDataView` combines it with a non-empty `search.value` and
       * `pagination.itemCount` to classify true empty vs filtered-to-zero itself.
       */
      hasActiveFilters: boolean;
    }
  | {
      onClearFilters?: undefined;
      /** See above. Defaults to `false` (no filters to clear). */
      hasActiveFilters?: boolean;
    }
);

// Re-exported for callers that need PF's column-management shape directly.
export type { ColumnManagementModalColumn };

/**
 * `LwDataView` column-management catalog entry — an `LwDataViewTh` plus the
 * visibility state `ColumnManagementModal` needs. Callers hydrate the full
 * column catalog as these; `LwDataView` derives PF's
 * `ColumnManagementModalColumn[]` (including `isUntoggleable` — the first
 * column and any sticky column can't be hidden without breaking the table)
 * internally, so no call site recomputes that shape itself.
 */
export type LwDataViewManageColumn = LwDataViewTh & {
  key: string;
  isShown: boolean;
  isShownByDefault: boolean;
};

// ─── Owned props ──────────────────────────────────────────────────────────────

type LwDataViewOwnedProps = {
  /**
   * When `true`, the assembly activates the loading state and shows the default
   * `SkeletonTableBody` automatically — no `activeState` required from the call site.
   * When loading ends and `rows` is empty, the assembly transitions to the empty
   * state automatically. Use `emptyState` to configure the empty state copy and
   * clear-filters action.
   *
   * Explicit `activeState` overrides this derivation entirely (backward compat for
   * callers using `useTableActiveState` hooks).
   */
  isLoading?: boolean;
  /**
   * `true` while `rows` are the previous query's result, shown until the next
   * one lands (e.g. react-query placeholder data). Unlike `isLoading` it keeps
   * the toolbar and `panel` mounted, but it is never classified as true empty:
   * a stale 0-row result must not flash the "no data" state (or unmount the
   * search box) while a refetch is in flight.
   */
  isPlaceholderData?: boolean;
  /**
   * `true` when the data failed to load: the table shows `LwErrorState` with
   * `errorState` copy (or `bodyStates[DataViewState.error]`). Wins over
   * `isLoading`; explicit `activeState` still wins over both.
   */
  isError?: boolean;
  /** Copy for the `isError` state. Defaults: "Unable to load data" and a retry hint. */
  errorState?: { titleText?: string; bodyText?: string };
  /**
   * Explicit loading/error/empty state override. Prefer `isLoading` for the common
   * case — the assembly derives `loading` and `empty` states automatically from
   * `isLoading` and `rows`. Use this only when finer control is needed (e.g., error
   * state, or callers using `useTableActiveState`-style hooks).
   */
  activeState?: DataViewState;
  /**
   * Column definitions. Accepts `LwDataViewTh` (Lightwell extension of PF `DataViewTh`).
   * Add `props.isSortable: true` to opt a specific column in to automatic sort
   * injection — sort is off by default (see `LwDataViewTh`).
   *
   * Pass a stable catalog (a module constant, or `useMemo` over the inputs that
   * change it): a new array rebuilds every row, so building it inline re-renders
   * the whole table on each page render (a search keystroke, say).
   */
  columns: LwDataViewColumn[];
  /** Row definitions. Accepts `LwDataViewTr` (Lightwell extension of PF `DataViewTr`).
   * Supports PF `Td` passthrough via `props`, including `isStickyColumn` /
   * `hasLeftBorder` / `hasRightBorder` for sticky columns, and `sortValue` for
   * content-based sort (D16) — see `LwDataViewTd`. */
  rows?: LwDataViewTr[];
  /**
   * Records (`{ id, ...fields }`) — the kit builds every cell from `item[column.key]`
   * by the column's `type` (D31). Wins over `rows`.
   */
  items?: LwDataViewItem[];
  /** `link` columns: called with the record and the column `key` when its link is activated. */
  onItemSelect?: (item: LwDataViewItem, key: string) => void;
  /** `link` columns: which records link (default: all). */
  isItemSelectable?: (item: LwDataViewItem) => boolean;
  /** `link` columns with `opens: 'drawer'`: the selected record's link reports `aria-expanded`. */
  selectedItemId?: string;
  /**
   * Like `selectedItemId`, for a selection several records share (e.g. every row of the
   * advisory the drawer shows, D51). Wins over `selectedItemId`. Pass a stable function
   * (`useCallback`): a new one rebuilds every row.
   */
  isItemSelected?: (item: LwDataViewItem) => boolean;
  /** `switch` controls: called with the record, the new state and the column `key`. */
  onItemToggle?: (item: LwDataViewItem, checked: boolean, key: string) => void;
  /** Table body states to render per `activeState`. */
  bodyStates?: Partial<Record<DataViewState, ReactNode>>;
  headStates?: Partial<Record<DataViewState, ReactNode>>;
  /**
   * Default empty state, rendered when `activeState` is `DataViewState.empty`
   * (and no `bodyStates[DataViewState.empty]` override is given). Falls back to a
   * generic "No results found" when absent. Two layouts:
   *
   * - **Filtered-to-zero** (`emptyState.hasActiveFilters` is true, or
   *   `search.value` is non-empty, or
   *   `pagination.itemCount > 0`): rendered **below the table headers**,
   *   outside the horizontal scroll container, with the built-in toolbar and
   *   `panel` kept so the user can recover. Uses `titleText` / `bodyText` and
   *   the Reset button (when `onClearFilters` is supplied).
   * - **True empty** (none of the above): rendered **alone** — no table
   *   headers, built-in toolbar (including `toolbarSlot`) or `panel`, since
   *   there is nothing to filter. Uses `noData` copy and no Reset button. A
   *   caller that needs the toolbar or panel to stay visible while empty must
   *   set `hasActiveFilters`, or use `bodyStates[DataViewState.empty]`.
   *
   * The caller passes facts (`hasActiveFilters`, copy for each case); the
   * classification lives here so pages don't re-derive it.
   *
   * Use `bodyStates[DataViewState.empty]` for a fully custom in-table override.
   */
  emptyState?: LwDataViewEmptyStateConfig;
  /**
   * Optional callback invoked when the user sorts a column. The assembly manages
   * sort UI state (active column indicator) internally — `onSortChange` is only
   * needed when the call site must react to sort changes (e.g., to re-fetch with
   * API sort params). When passed, the caller owns the order: `rows` are
   * rendered as given, not re-sorted. Column headers are not sortable by
   * default; opt in per-column via `LwDataViewTh.props.isSortable = true`.
   */
  onSortChange?: (columnIndex: number, direction: 'asc' | 'desc', key?: string) => void;
  /**
   * Controlled sort, by column `key` (e.g. a sort kept in URL params). When set, the
   * header shows this sort and a click only reports it through `onSortChange` (with the
   * column `key`); the caller supplies rows in that order. Omit for kit-owned sort state.
   */
  sort?: { key: string; direction: 'asc' | 'desc' };
  /**
   * Search input for the built-in toolbar. When provided (along with `pagination`
   * or `panelToggle`), `LwDataView` renders `LwDataViewToolbar` internally —
   * no explicit `<LwDataViewToolbar>` child required.
   * Toolbar is hidden during `activeState === DataViewState.loading`.
   */
  search?: LwDataViewSearchProps;
  /**
   * Filters (D50): a stable catalog of checkbox facets (`items`) plus controlled
   * `values` / `onChange`. Renders the filter panel (the `panel` drawer: a
   * "Filters (n)" head, a checkbox group per facet, Reset) and the toolbar's
   * panel toggle, so the page passes neither `panel` nor `panelToggle`. Any
   * checked option counts as an active filter for the empty state, and its
   * "Reset filters" button clears them, so the page passes neither
   * `emptyState.hasActiveFilters` nor `onClearFilters`. Free text is `search`.
   * A caller-composed `panel` takes precedence over the generated one.
   * The page keeps the state (it drives the query) and resets its page on change.
   */
  filters?: LwDataViewFiltersConfig;
  /**
   * Pagination for the built-in top toolbar. Omit `page`/`perPage`/`onSetPage`/
   * `onPerPageSelect` for uncontrolled behavior — `LwDataView` owns page state
   * internally (default `perPage` from `components.config.ts`'s
   * `dataView.defaultPerPage`), top and bottom pagination stay in sync. Provide
   * them explicitly only when something needs to react to page changes (e.g.
   * server-paginated data that must refetch). Top and bottom pagination (see
   * `showBottomPagination`) are PF's default size. Both hide while every item fits on page 1 at the smallest
   * page size, so a call site passes `pagination` unconditionally.
   *
   * `itemCount` is required for server-paginated data (only the caller knows
   * the total); omit it under `isResident`, where the assembly derives it.
   */
  pagination?: Omit<LwDataViewPaginationProps, 'itemCount'> & { itemCount?: number };
  /**
   * Declares `rows` to be the **complete** result set, not one server page.
   * The assembly then owns paging: it sorts across every row and slices the
   * requested page out of the sorted set, and derives `pagination.itemCount`
   * from `rows.length`.
   *
   * Default `false` — rows are assumed to be a single server page, so they are
   * sorted and rendered as given. Slicing resident rows at the call site is the
   * bug this prop exists to prevent: the assembly would only ever see one page
   * and sort within it, so a sort would silently reorder the current page
   * instead of the whole set.
   */
  isResident?: boolean;
  /**
   * Panel toggle button for the built-in toolbar — opens/closes the `panel` drawer.
   * Pass `{}` for uncontrolled behavior: `LwDataView` owns expanded state, seeded
   * from the active breakpoint and reset on breakpoint crossings (D15) — a page
   * never needs to decide whether the panel starts open. Pass `isExpanded` /
   * `onToggle` explicitly only to take full control (controlled mode).
   */
  panelToggle?: LwDataViewPanelToggleProps;
  /**
   * Content injected into the built-in toolbar between the panel-toggle/manage-columns
   * buttons and the pagination control. Only meaningful when the toolbar is built-in
   * (`search`, `pagination`, or `panelToggle` is provided).
   */
  toolbarSlot?: ReactNode;
  /**
   * When `false`, suppresses the bottom footer pagination that `LwDataView` renders
   * by default whenever `pagination` is set, not loading, and `itemCount > 0`.
   * Mutually exclusive with providing a pagination `<LwDataViewToolbar>` in `footer`.
   */
  showBottomPagination?: boolean;
  /**
   * Opt out of the default `Card` wrapper (see `components.config.ts`'s
   * `dataView.isCardless`, default `false`). `CardHeader` hosts the built-in
   * toolbar, `CardBody` hosts the full data-view surface (table + drawer +
   * bottom pagination). Set `true` for pages that already provide their own
   * container chrome.
   */
  isCardless?: boolean;
  /**
   * Table background (PF `pf-m-no-plain-on-glass`). `'auto'` (default, see
   * `components.config.ts`'s `dataView.hasBackground`) paints it when toolbar
   * chrome is present — `search`, shown `pagination`, `panelToggle`,
   * `toolbarSlot`, or `children` above the table — and keeps the table plain
   * otherwise. `true` / `false` force it on / off. The scroll wrappers are
   * independent of this and always present (D30).
   */
  hasBackground?: 'auto' | boolean;
  /** Arbitrary chrome above the table, inside `DataView`. */
  children?: ReactNode;
  /** Chrome after the table, inside `DataView` (e.g. custom footer chrome).
   * For bottom pagination, prefer `showBottomPagination` instead. */
  footer?: ReactNode;
  /** PF `DataView` selection context — wires bulk-select/checkbox state to the table. */
  selection?: DataViewProps['selection'];
  /** className for the outer `DataView` host. */
  wrapperClassName?: string;
  /** style for the outer `DataView` host. */
  wrapperStyle?: CSSProperties;
  /** OUIA id for the outer `DataView` host. */
  containerOuiaId?: string;
  /** Opt-in drawer panel body content. When provided, wraps the table in `LwDrawer`. */
  panel?: ReactNode;
  /** Optional drawer panel head content. Only meaningful when `panel` is provided. */
  panelHead?: ReactNode;
  /**
   * Drawer close handler — renders a close button in the panel head.
   * When `panelToggle` is provided, its `onToggle` is used automatically;
   * this prop is only needed when the panel is controlled without a toolbar
   * toggle button.
   */
  onPanelClose?: () => void;
  /**
   * Controlled expanded state for the drawer, for panels without a toolbar
   * toggle button. Omit for uncontrolled behavior (see `panelToggle`) —
   * this is the escape hatch for the rare case a page genuinely needs to
   * own panel-expanded state itself.
   */
  isPanelExpanded?: boolean;
  /** PF `DrawerPanelContent` passthrough. */
  panelProps?: Omit<DrawerPanelContentProps, 'children'>;
  /**
   * Where the panel sits inline beside the table (default: at `2xl` and above); below
   * it, the standard drawer overlay. The panel starts open where it sits inline.
   */
  responsive?: LwDrawerResponsiveConfig;
  /**
   * Opt-in column management. `LwDataView` renders `ColumnManagementModal` and
   * manages its open state. The built-in toolbar renders the "Manage columns"
   * trigger automatically when this is set. Pass the full column catalog
   * (shown and hidden) as `columns` — `LwDataView` derives PF's
   * `ColumnManagementModalColumn[]`, including which columns can't be
   * toggled off, internally.
   */
  manageColumns?: {
    columns: LwDataViewManageColumn[];
    onApply: (columns: ColumnManagementModalColumn[]) => void;
    onReset: () => void;
  };
};

export type LwDataViewProps = LwDataViewOwnedProps &
  Omit<
    DataViewTableBasicProps,
    'variant' | 'columns' | 'rows' | 'bodyStates' | 'headStates' | 'isSticky' | 'isTreeTable'
  >;

// ─── Content-sort helpers (module-scope, pure — no component state) ───────────

/** Cells for a row, regardless of which `LwDataViewTr` shape (bare array or `{row}`) was used. */
function getRowCells(row: LwDataViewTr): LwDataViewTd[] {
  return isDataViewTrObject(row) ? (row.row as LwDataViewTd[]) : (row as LwDataViewTd[]);
}

/** A cell's comparable value: explicit `sortValue`, else its own content when
 * that's a string/number, else `''` (ties — stable sort keeps original order). */
function getCellSortValue(cell: LwDataViewTd | undefined): string | number {
  if (cell == null) return '';
  if (isDataViewTdObject(cell)) {
    const sortValue = (cell.props as { sortValue?: string | number } | undefined)?.sortValue;
    if (sortValue !== undefined) return sortValue;
    return typeof cell.cell === 'string' || typeof cell.cell === 'number' ? cell.cell : '';
  }
  return typeof cell === 'string' || typeof cell === 'number' ? cell : '';
}

/** Numeric compare for numbers; locale-aware natural compare for strings (so
 * "Item 9" sorts before "Item 10"). Mixed types fall back to string compare. */
function compareSortValues(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/** Stable sort by a derived value (ties keep their original order). */
function sortStable<T>(
  list: T[],
  valueOf: (entry: T) => string | number,
  direction: 'asc' | 'desc' = 'asc',
): T[] {
  return list
    .map((entry, index) => ({ entry, index, value: valueOf(entry) }))
    .sort((a, b) => {
      const cmp = compareSortValues(a.value, b.value);
      const signed = direction === 'asc' ? cmp : -cmp;
      return signed !== 0 ? signed : a.index - b.index;
    })
    .map((decorated) => decorated.entry);
}

/** `sortValue` is Lightwell-owned, read by the sort step above — strip it before
 * PF's `Td` ever sees the cell, same as `isSortable` is stripped from columns. */
function stripCellSortValue(cell: LwDataViewTd): DataViewTd {
  if (isDataViewTdObject(cell)) {
    const { sortValue, ...restProps } =
      (cell.props as { sortValue?: string | number } | undefined) ?? {};
    void sortValue; // destructured only to exclude it from restProps
    return { cell: cell.cell, props: restProps } as DataViewTd;
  }
  return cell as DataViewTd;
}

function stripRowSortValues(row: LwDataViewTr): DataViewTr {
  if (isDataViewTrObject(row)) {
    return { ...row, row: row.row.map(stripCellSortValue) } as DataViewTr;
  }
  return (row as LwDataViewTd[]).map(stripCellSortValue) as unknown as DataViewTr;
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Kit **assembly unit** — `data-view/table`. Full data-view surface with
 * built-in toolbar, sort, empty-state, and drawer panel support.
 *
 * - **Toolbar** — opt-out: pass `search` / `pagination` / `panelToggle` to get
 *   the toolbar rendered internally. Hidden during loading automatically.
 * - **State** — pass `isLoading` and let the assembly derive `loading` / `empty`
 *   states. Explicit `activeState` still wins.
 * - **Sort** — off by default (a half-working sort against server-paginated
 *   data silently produces wrong cross-page ordering). Opt in per-column via
 *   `LwDataViewTh.props.isSortable = true` once the call site owns correct
 *   full-dataset ordering. Pass `onSortChange` to react to sort changes
 *   (e.g., for API-driven sort); rows then render in the order given.
 * - **Empty state** — built-in when `rows` is empty and not loading; configure
 *   copy and clear-filters via `emptyState`. Override in-table via `bodyStates`.
 * - **Loading skeleton** — built-in: `SkeletonTableBody` renders automatically
 *   when loading; override via `bodyStates[DataViewState.loading]`.
 * - **Panel** — `panelToggle` drives both the toolbar button and the drawer
 *   expanded/close state; no need to pass `isPanelExpanded` or `onPanelClose` separately.
 * - **Visual defaults** — `gridBreakPoint`, `isStriped`, `hasBackground`
 *   come from `components.config.ts`; override per call site as needed.
 *
 * See `../ROADMAP.md` for family context.
 */
export function LwDataView({
  isLoading,
  isPlaceholderData,
  isError,
  errorState,
  activeState,
  columns: columnsProp,
  rows: rowsProp,
  items,
  onItemSelect,
  isItemSelectable,
  selectedItemId,
  isItemSelected,
  onItemToggle,
  bodyStates,
  headStates,
  emptyState,
  onSortChange,
  sort,
  search,
  filters,
  pagination,
  isResident,
  panelToggle,
  toolbarSlot,
  showBottomPagination,
  isCardless,
  hasBackground,
  children,
  footer,
  selection,
  wrapperClassName,
  wrapperStyle,
  containerOuiaId,
  panel,
  panelHead,
  onPanelClose,
  isPanelExpanded,
  panelProps,
  responsive,
  manageColumns,
  ...rest
}: LwDataViewProps) {
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const {
    isCardless: defaultCardless,
    hasBackground: defaultHasBackground,
    defaultPerPage,
    builtInPaginationItemProps,
    stickyMinWidth: _stickyMinWidth,
    ...pfDefaults
  } = getLwDataViewDefaults();
  void _stickyMinWidth; // read by the cell builder; kept off PF's table props
  const cardless = isCardless ?? defaultCardless ?? false;

  // ─── Columns + rows (D31) ─────────────────────────────────────────────────
  // Visible columns with sticky props resolved. `items` stay records through sort
  // and paging; only the page on screen becomes rows (see `pagedRows`).
  const { columns, sticky } = useMemo(
    () => resolveColumns(expandColumns(columnsProp)),
    [columnsProp],
  );
  // Event handlers run after commit, so cells call the latest ones through a ref:
  // a page passing inline handlers must not rebuild every row on every render.
  // Only whether a handler exists changes what a cell renders.
  const handlersRef = useRef({ onItemSelect, onItemToggle });
  useLayoutEffect(() => {
    handlersRef.current = { onItemSelect, onItemToggle };
  });
  const hasItemSelect = onItemSelect != null;
  const hasItemToggle = onItemToggle != null;
  // `list` cells: which rows show every entry. A store the cells subscribe to, so
  // a toggle never rebuilds the rows (see `createDataViewExpansion`).
  const [expansion] = useState(createDataViewExpansion);
  const itemSelect: LwDataViewItemSelect<LwDataViewItem> = useMemo(
    () => ({
      expansion,
      onItemSelect: hasItemSelect
        ? (item, key) => handlersRef.current.onItemSelect?.(item, key)
        : undefined,
      isItemSelectable,
      selectedItemId,
      isItemSelected,
      onItemToggle: hasItemToggle
        ? (item, checked, key) => handlersRef.current.onItemToggle?.(item, checked, key)
        : undefined,
    }),
    [hasItemSelect, isItemSelectable, selectedItemId, isItemSelected, hasItemToggle, expansion],
  );
  // Records or prebuilt rows — whichever the page passed. Records are sorted and
  // paged as data; their cells are built only for the rows on screen (below).
  const rowCount = items ? items.length : (rowsProp?.length ?? 0);

  // ─── Active state derivation ──────────────────────────────────────────────
  // Explicit `activeState` wins (backward compat for callers using
  // useTableActiveState hooks). When absent, the assembly derives from `isLoading`
  // and `rows`: loading → skeleton; empty rows → empty state; else normal render.
  const derivedActiveState: DataViewState | undefined = (() => {
    if (isLoading) return DataViewState.loading;
    if (rowCount === 0) return DataViewState.empty;
    return undefined;
  })();
  const resolvedActiveState = activeState ?? (isError ? DataViewState.error : derivedActiveState);

  // ─── Sort state (internal) ────────────────────────────────────────────────
  // Sort is off by default — call sites opt in per-column via
  // `LwDataViewTh.props.isSortable = true`, only once they own correct
  // full-dataset ordering (resident data, or API-driven sort via
  // `onSortChange`). The assembly owns the sort indicator state;
  // `onSortChange` is the optional escape hatch for call sites that need to
  // react (e.g., to re-fetch sorted data from an API).
  const [sortState, setSortState] = useState<
    | {
        columnIndex: number;
        direction: 'asc' | 'desc';
        /** The column set this sort was chosen against. */
        columnSignature: string;
      }
    | undefined
  >(undefined);

  // Sort is tracked by column index: when the visible column set changes (manage
  // columns, a different catalog), a stale index would point at another field — clear
  // it. Cleared during render, not in an effect: no extra commit on every mount.
  const columnSignature = columns.map((column, index) => column.key ?? index).join('\u0000');
  if (sortState && sortState.columnSignature !== columnSignature) setSortState(undefined);
  // A controlled `sort` names its column by key, so a conditional column never shifts it.
  const isSortControlled = sort !== undefined;
  const controlledSortIndex = sort
    ? (columns as LwDataViewTh[]).findIndex((column) => column.key === sort.key)
    : -1;
  const activeSort: { columnIndex: number; direction: 'asc' | 'desc' } | undefined =
    isSortControlled
      ? controlledSortIndex >= 0
        ? { columnIndex: controlledSortIndex, direction: sort.direction }
        : undefined
      : sortState?.columnSignature === columnSignature
        ? sortState
        : undefined;

  const handleSortColumn = useCallback(
    (columnIndex: number, direction: 'asc' | 'desc') => {
      if (!isSortControlled) setSortState({ columnIndex, direction, columnSignature });
      onSortChange?.(columnIndex, direction, (columns as LwDataViewTh[])[columnIndex]?.key);
    },
    [onSortChange, columnSignature, isSortControlled, columns],
  );

  // ─── Sort injection ───────────────────────────────────────────────────────
  // Injects PF sort props only into columns with `isSortable === true`.
  // Strips `isSortable` before PF sees the column definitions.
  const processedColumns: DataViewTh[] = useMemo(
    () =>
      (columns as LwDataViewTh[]).map((col, idx) => {
        if (!col || typeof col !== 'object' || !('header' in col)) {
          return col as unknown as DataViewTh;
        }
        const { isSortable, defaultSortDirection, ...colProps } = col.props ?? {};
        const help = withColumnHelp(col, isSortable === true);
        // Kit defaults, then help props; the column's own props win (except the class list).
        // Headers stay on one line: PF DataView headers truncate by default, which cuts
        // labels to a few characters (worst inside the help grid).
        const props = {
          modifier: 'nowrap' as const,
          ...help.props,
          ...colProps,
          className: mergeClassNames(colProps.className, help.props.className),
        };
        if (isSortable !== true) {
          // Default: not opted in — strip `isSortable` flag, pass other props through.
          return { cell: help.cell, props } as DataViewTh;
        }
        return {
          cell: help.cell,
          props: {
            ...props,
            sort: {
              columnIndex: idx,
              sortBy: {
                index: activeSort?.columnIndex,
                direction: activeSort?.direction,
                defaultDirection: defaultSortDirection,
              },
              onSort: (_event: unknown, _columnIndex: number, direction: string) => {
                handleSortColumn(idx, direction as 'asc' | 'desc');
              },
            },
          },
        } as DataViewTh;
      }),
    [columns, activeSort, handleSortColumn],
  );

  // ─── Content-based sort (D16) ─────────────────────────────────────────────
  // A table sorts content — not business logic. By the time a row reaches
  // `LwDataView`, hydration already decided each cell's true orderable value;
  // there is nothing left to invoke here except a plain comparator. Reorders
  // already-resident `rows` directly: no page-side comparator, no callback
  // required for any column whose cell is a string/number or that supplies
  // `sortValue`. Skipped when `onSortChange` is passed: those callers'
  // dataset isn't fully resident (server-paginated), so they re-fetch with a
  // sort param and `rows` already arrive in the right order.
  const isCallerSorted = onSortChange !== undefined || isSortControlled;
  const sortColumn = activeSort && !isCallerSorted ? columns[activeSort.columnIndex] : undefined;
  const sortDirection = activeSort?.direction;
  // Records sort on their raw values (`sortValueOf`), before any cell exists.
  const sortedItems = useMemo(
    () =>
      items && sortColumn
        ? sortStable(items, (item) => sortValueOf(sortColumn, item), sortDirection)
        : items,
    [items, sortColumn, sortDirection],
  );
  const sortedRows: DataViewTr[] = useMemo(() => {
    if (items) return [];
    const rows = rowsProp ?? [];
    const ordered =
      activeSort && !isCallerSorted
        ? sortStable(
            rows,
            (row) => getCellSortValue(getRowCells(row)[activeSort.columnIndex]),
            activeSort.direction,
          )
        : rows;
    // `sortValue` is Lightwell-owned — strip it before PF's `Td` ever sees the
    // cell, regardless of whether this column is the active sort.
    return ordered.map(stripRowSortValues);
  }, [items, rowsProp, activeSort, isCallerSorted]);

  // The panel sits inline at `2xl`+ unless the call site moves the breakpoint.
  const inlineAt = responsive?.inline ?? '2xl';

  // ─── Panel expanded: breakpoint-owned default, call-site override ────────
  // Presentational state — a page should never need to decide whether the
  // panel starts open (D15). Uncontrolled by default: seed expanded state
  // from the active breakpoint (open at/above `responsive.inline`, default
  // `'2xl'`) and reset it whenever the viewport crosses that threshold,
  // discarding any manual toggle made within the prior breakpoint class —
  // the same behavior pages used to hand-roll individually before this.
  // A call site that passes `panelToggle.isExpanded` or `isPanelExpanded`
  // explicitly takes full control (controlled mode) — the escape hatch for
  // the rare case a page genuinely needs to own this.
  const bp = useLwBreakpoint();
  const isDefaultExpanded = isBreakpointAtLeast(bp, inlineAt);

  const [internalExpanded, setInternalExpanded] = useState(isDefaultExpanded);
  const prevDefaultExpandedRef = useRef(isDefaultExpanded);
  useEffect(() => {
    if (isDefaultExpanded !== prevDefaultExpandedRef.current) {
      prevDefaultExpandedRef.current = isDefaultExpanded;
      setInternalExpanded(isDefaultExpanded);
    }
  }, [isDefaultExpanded]);
  const toggleInternalExpanded = useCallback(() => setInternalExpanded((prev) => !prev), []);

  // Filters bring their panel, and so the toolbar toggle that opens it.
  const effectivePanelToggle = panelToggle ?? (filters ? {} : undefined);
  const callerIsExpanded = effectivePanelToggle?.isExpanded ?? isPanelExpanded;
  const isPanelControlled = callerIsExpanded !== undefined;
  const resolvedIsPanelExpanded = isPanelControlled ? callerIsExpanded! : internalExpanded;
  const resolvedOnPanelClose =
    effectivePanelToggle?.onToggle ??
    onPanelClose ??
    (isPanelControlled ? undefined : toggleInternalExpanded);

  // Concrete panelToggle handed to the built-in toolbar — resolves the
  // optional `isExpanded`/`onToggle` above into values the toggle button
  // can actually render/call, whether the call site took control or not.
  const resolvedPanelToggle = effectivePanelToggle
    ? {
        isExpanded: resolvedIsPanelExpanded,
        onToggle: effectivePanelToggle.onToggle ?? toggleInternalExpanded,
        label: effectivePanelToggle.label,
      }
    : undefined;

  // ─── Empty state ──────────────────────────────────────────────────────────
  const {
    [DataViewState.empty]: callerEmptyBody,
    [DataViewState.loading]: callerLoadingBody,
    ...otherBodyStates
  } = bodyStates ?? {};
  const useExternalEmptyState = resolvedActiveState === DataViewState.empty && !callerEmptyBody;
  // True empty = nothing to show AND nothing the user could clear. Filtering
  // chrome (toolbar + panel) is meaningless there, so it is not rendered. A
  // caller signals "filters are active" via `emptyState.hasActiveFilters`
  // or a non-empty `search.value`;
  // otherwise the zero rows are the real data. A positive
  // `pagination.itemCount` means results exist beyond this (empty) page, so
  // the pagination controls must stay reachable. Placeholder rows are never
  // the real data, so they are not true empty either.
  // Filters (D50): a checked option is an active filter. Clearing also empties
  // the `search` box: the reset must undo everything that narrowed the rows, or
  // it can leave zero.
  const activeFilterCount = filters ? countActiveFilterValues(filters) : 0;
  const hasFilterValues = activeFilterCount > 0;
  const clearFilters = filters
    ? () => {
        filters.onChange(clearedFilterValues(filters));
        if (search?.value) (search.onClear ?? (() => search.onChange('')))();
      }
    : undefined;
  const hasActiveFilters = (emptyState?.hasActiveFilters ?? false) || hasFilterValues;
  const onClearFilters = emptyState?.onClearFilters ?? clearFilters;
  const isTrueEmpty =
    useExternalEmptyState &&
    !isPlaceholderData &&
    !hasActiveFilters &&
    // Typed text, not the applied search: the box must not vanish mid-typing.
    !search?.value &&
    !((pagination?.itemCount ?? 0) > 0);
  // Reset / search live in the toolbar that true empty unmounts. If one of them
  // had focus, the browser drops it to <body>; hand it to the empty state so
  // keyboard and screen-reader users land on the new content, not the page top.
  // Only on the filtered → true-empty transition, and only when focus was lost.
  const emptyStateId = useId();
  const wasTrueEmptyRef = useRef(isTrueEmpty);
  useEffect(() => {
    const becameTrueEmpty = isTrueEmpty && !wasTrueEmptyRef.current;
    wasTrueEmptyRef.current = isTrueEmpty;
    if (!becameTrueEmpty) return;
    const active = document.activeElement;
    if (!active || active === document.body) {
      document.getElementById(emptyStateId)?.focus();
    }
  }, [isTrueEmpty, emptyStateId]);
  // Pass activeState=undefined so PF renders an empty tbody (headers stay visible)
  // rather than activating the in-table body-state slot.
  const tableActiveState = useExternalEmptyState ? undefined : resolvedActiveState;

  // ─── Pagination: uncontrolled by default, call-site override ─────────────
  // Presentational state — a page should never need to hand-roll
  // `useState(1)` just to turn pagination on. Uncontrolled unless the call
  // site supplies `page`/`onSetPage` (or `perPage`/`onPerPageSelect`)
  // explicitly — the escape hatch for server-paginated data that needs to
  // know when the page changes to refetch (e.g. Beacon).
  const [internalPage, setInternalPage] = useState(1);
  const [internalPerPage, setInternalPerPage] = useState(defaultPerPage ?? 10);
  const isPageControlled = pagination?.page !== undefined;
  const requestedPage = pagination?.page ?? internalPage;
  const resolvedPerPage = pagination?.perPage ?? internalPerPage;

  const resolvedPagination: LwDataViewPaginationProps | undefined = pagination
    ? {
        ...pagination,
        // Resident rows are the whole result set, so the assembly knows the
        // total — a call site has nothing to say about it.
        itemCount: isResident ? rowCount : (pagination.itemCount ?? 0),
        // Clamp only the page the assembly owns (uncontrolled). When resident
        // rows shrink below the current page (e.g. after a filter), snapping an
        // uncontrolled page back into range avoids a blank table. A *controlled*
        // page belongs to the caller: silently showing a different page than its
        // state — without calling onSetPage — would desync the two, so leave it
        // as given and let the caller reset it (as Beacon does on filter change).
        page:
          isResident && !isPageControlled
            ? Math.max(1, Math.min(requestedPage, Math.ceil(rowCount / resolvedPerPage)))
            : requestedPage,
        perPage: resolvedPerPage,
        // Caller callbacks observe; whatever the caller does not control stays
        // assembly state. So a page can persist only `perPage` and still get the
        // page reset that a per-page change brings.
        onSetPage: (event, newPage, ...rest) => {
          pagination.onSetPage?.(event, newPage, ...rest);
          if (!isPageControlled) setInternalPage(newPage);
        },
        onPerPageSelect: (event, newPerPage, newPage, ...rest) => {
          pagination.onPerPageSelect?.(event, newPerPage, newPage, ...rest);
          if (pagination.perPage === undefined) setInternalPerPage(newPerPage);
          if (!isPageControlled) setInternalPage(newPage);
        },
      }
    : undefined;

  // Nothing to page or resize when every item fits on page 1 at the smaller of the
  // current page size and the smallest per-page option: the controls would only
  // state "1 - 5 of 5". Hidden top and bottom; they come back as soon as there is a
  // second page or a page size worth choosing.
  const smallestPerPage = Math.min(resolvedPerPage, PF_SMALLEST_PER_PAGE_OPTION);
  const shownPagination =
    resolvedPagination &&
    ((resolvedPagination.itemCount ?? 0) > smallestPerPage || (resolvedPagination.page ?? 1) > 1)
      ? resolvedPagination
      : undefined;

  // ─── Resident paging ──────────────────────────────────────────────────────
  // Slice *after* the sort above, never before: sorting a pre-sliced page
  // reorders that page only, leaving the rest of the set where it was. Pages
  // that slice their own resident rows reintroduce exactly that bug, which is
  // why `isResident` hands the whole set over instead.
  const residentPage = resolvedPagination?.page;
  const residentPerPage = resolvedPagination?.perPage;
  const pagedRows: DataViewTr[] = useMemo(() => {
    const pageOf = <T,>(list: T[]): T[] => {
      if (!isResident || !residentPage || !residentPerPage) return list;
      const start = (residentPage - 1) * residentPerPage;
      return list.slice(start, start + residentPerPage);
    };
    // Records: build cells for this page only — the rest of the set never renders.
    if (sortedItems) {
      return buildItemRows(pageOf(sortedItems), columns, sticky, itemSelect) as DataViewTr[];
    }
    return pageOf(sortedRows);
  }, [
    sortedItems,
    sortedRows,
    columns,
    sticky,
    itemSelect,
    isResident,
    residentPage,
    residentPerPage,
  ]);

  // ─── Default loading skeleton ─────────────────────────────────────────────
  // When loading and no caller override, render SkeletonTableBody with sensible
  // dimensions derived from the pagination perPage and column count.
  const defaultLoadingBody = (
    <SkeletonTableBody
      rowsCount={resolvedPagination?.perPage ?? 5}
      columnsCount={processedColumns.length}
    />
  );

  const mergedBodyStates: Partial<Record<DataViewState, ReactNode>> = {
    [DataViewState.loading]: callerLoadingBody ?? defaultLoadingBody,
    [DataViewState.error]: (
      <LwErrorState
        titleText={errorState?.titleText ?? 'Unable to load data'}
        bodyText={
          errorState?.bodyText ??
          'There was an error retrieving data. Check your connection and try again.'
        }
        // No default footer: its call to action leaves the page.
        customFooter={<></>}
      />
    ),
    ...otherBodyStates,
    ...(callerEmptyBody ? { [DataViewState.empty]: callerEmptyBody } : {}),
  };

  // True empty never borrows the filtered-to-zero copy ("Reset filters…").
  const emptyTitleText =
    (isTrueEmpty ? emptyState?.noData?.titleText : emptyState?.titleText) ?? 'No results found';
  const emptyBodyText = isTrueEmpty ? emptyState?.noData?.bodyText : emptyState?.bodyText;
  const trueEmptyInterior = isTrueEmpty ? emptyState?.noData?.children : undefined;
  const emptyStateChildren = trueEmptyInterior ?? (
    <>
      {emptyBodyText ? <EmptyStateBody>{emptyBodyText}</EmptyStateBody> : null}
      {!isTrueEmpty && onClearFilters ? (
        <EmptyStateFooter>
          <EmptyStateActions>
            <LwButton variant='primary' onClick={onClearFilters}>
              Reset filters
            </LwButton>
          </EmptyStateActions>
        </EmptyStateFooter>
      ) : null}
    </>
  );
  const emptyStateNode = useExternalEmptyState ? (
    <LwEmptyState
      headingLevel='h2'
      icon={(isTrueEmpty ? emptyState?.noData?.icon : undefined) ?? SearchIcon}
      id={emptyStateId}
      tabIndex={isTrueEmpty ? -1 : undefined}
      titleText={emptyTitleText}
      variant={EmptyStateVariant.sm}
    >
      {emptyStateChildren}
    </LwEmptyState>
  ) : null;

  // ─── Built-in toolbar ─────────────────────────────────────────────────────
  // Rendered when the caller passes any of search / pagination / panelToggle.
  // Hidden during loading — the assembly manages visibility so callers don't
  // need to gate it manually.
  const hasBuiltInToolbar = !!(search || shownPagination || effectivePanelToggle);
  // Toolbar chrome keys the table background in `'auto'`. Derived from what the
  // caller configured, not from what is on screen, so the surface doesn't flip
  // while the toolbar hides during loading.
  const hasToolbarChrome = hasBuiltInToolbar || !!toolbarSlot || !!children;
  const backgroundMode = hasBackground ?? defaultHasBackground ?? 'auto';
  const isNoPlainOnGlass = backgroundMode === 'auto' ? hasToolbarChrome : backgroundMode;
  const isLoadingState = resolvedActiveState === DataViewState.loading;

  // Hidden while loading, except while the user has search text: a search that
  // refetches must not take the box away mid-typing (same rule as true empty).
  const isToolbarHiddenWhileLoading = isLoadingState && !search?.value && !hasFilterValues;
  const builtInToolbarNode =
    hasBuiltInToolbar && !isToolbarHiddenWhileLoading && !isTrueEmpty ? (
      <LwDataViewToolbar
        search={search}
        pagination={shownPagination}
        paginationItemProps={builtInPaginationItemProps}
        panelToggle={resolvedPanelToggle}
        manageColumns={!!manageColumns}
      >
        {toolbarSlot}
      </LwDataViewToolbar>
    ) : null;

  // ─── Built-in bottom pagination ───────────────────────────────────────────
  // Shown by default when there is something to page (see `shownPagination`) and
  // not loading. Pass `showBottomPagination={false}` to suppress.
  const builtInBottomToolbarNode =
    showBottomPagination !== false && shownPagination && !isLoadingState ? (
      <LwDataViewToolbar pagination={{ ...shownPagination, variant: 'bottom' }} />
    ) : null;

  // ─── Table props ──────────────────────────────────────────────────────────
  // PF's own `isSticky` is never forwarded into `DataViewTableBasic` — see the
  // `tableNode` comment below (it would force sticky-header on). The scroll
  // wrappers are built here instead, unconditionally.
  const tableProps = mergeComponentProps(
    { ...pfDefaults, isNoPlainOnGlass },
    {
      ...rest,
      columns: processedColumns,
      rows: pagedRows,
      bodyStates: mergedBodyStates,
      headStates,
    },
  );

  const contextValue = {
    onOpenManageColumns: manageColumns ? () => setIsColumnModalOpen(true) : undefined,
  };

  // ─── Column-management catalog derivation (D20) ───────────────────────────
  // Callers hydrate `manageColumns.columns` as a plain catalog; the
  // untoggleable rule (first column, or any sticky column, can't be hidden
  // without breaking the table) is a table-shape fact the assembly already
  // knows from `props.isStickyColumn` — computing it per call site was the
  // same uncontrolled-state gap `pagination`/`panelToggle` had before D15.
  const derivedAppliedColumns: ColumnManagementModalColumn[] = useMemo(
    () =>
      manageColumns?.columns.map((column, index) => ({
        key: column.key,
        title: column.header,
        isShown: column.isShown,
        isShownByDefault: column.isShownByDefault,
        isUntoggleable:
          index === 0 || column.isSticky === true || column.props?.isStickyColumn === true,
      })) ?? [],
    [manageColumns],
  );

  // ─── DataView branches ────────────────────────────────────────────────────
  // Always wrapped in Outer/InnerScrollContainer (D30). Built here rather than via
  // `DataViewTableBasic`'s own `isSticky`: PF couples that prop to also forcing
  // `isStickyHeader: true`, which needs a height-bounded scroll context we don't
  // have yet (D26) — so `isSticky` is never forwarded and the wrappers live here.
  //
  // The empty state nests inside `OuterScrollContainer` as a sibling of
  // `InnerScrollContainer`, keeping it coupled to the table's column width rather
  // than the full drawer+panel row's width once a `panel` is present.
  const tableNode = isTrueEmpty ? null : <DataViewTable {...tableProps} />;

  // True empty: no rows and nothing to clear — column headers would only label
  // an empty grid, so render the empty state alone.
  const tableAndEmptyState = isTrueEmpty ? (
    emptyStateNode
  ) : (
    <OuterScrollContainer>
      <InnerScrollContainer>{tableNode}</InnerScrollContainer>
      {emptyStateNode}
    </OuterScrollContainer>
  );

  const resolvedPanel =
    panel ??
    (filters && clearFilters ? (
      <LwDataViewFilterPanel filters={filters} onReset={clearFilters} />
    ) : undefined);
  const resolvedPanelHead =
    panel || !filters
      ? panelHead
      : (panelHead ?? <LwDataViewFilterPanelHead count={activeFilterCount} />);
  const tableSurface =
    resolvedPanel && !isTrueEmpty ? (
      <LwDrawer
        responsive={{ inline: inlineAt }}
        isExpanded={resolvedIsPanelExpanded}
        position='start'
        panelContent={resolvedPanel}
        panelHead={resolvedPanelHead}
        onPanelClose={resolvedOnPanelClose}
        panelProps={panelProps}
      >
        {tableAndEmptyState}
      </LwDrawer>
    ) : (
      tableAndEmptyState
    );

  // PF's DataView wraps every top-level child in a StackItem via
  // Children.map, including falsy ones (`false`, `undefined`) — an absent
  // slot still produces an empty StackItem that eats space. Filter before
  // handing children to DataView so Children.map never sees the gaps.
  const dataViewChildren = (
    [
      ['toolbar', cardless && builtInToolbarNode],
      ['children', children],
      ['table', tableSurface],
      ['bottom-toolbar', builtInBottomToolbarNode],
      ['footer', footer],
    ] as const
  )
    .filter(([, node]) => Boolean(node))
    .map(([key, node]) => <Fragment key={key}>{node}</Fragment>);

  const dataViewElement = (
    <DataView
      activeState={tableActiveState}
      selection={selection}
      ouiaId={containerOuiaId}
      className={mergeClassNames('lw-c-data-view', wrapperClassName)}
      style={wrapperStyle}
    >
      {dataViewChildren}
    </DataView>
  );

  // Default-on Card wrapper (D19): CardHeader hosts the built-in toolbar,
  // CardBody hosts the full data-view surface. The rounded-corner/surface
  // chrome this restores came free from PF Card defaults before D12 let
  // LwDataView render directly in PageSection — now a kit default instead
  // of page-local JSX. Opt out via `isCardless` for pages that already
  // provide their own container chrome.
  const dataView = cardless ? (
    dataViewElement
  ) : (
    <LwCard className='lw-c-data-view-card'>
      {builtInToolbarNode && <CardHeader>{builtInToolbarNode}</CardHeader>}
      <CardBody>{dataViewElement}</CardBody>
    </LwCard>
  );

  return (
    <DataViewInternalContext.Provider value={contextValue}>
      {dataView}
      {manageColumns && (
        <ColumnManagementModal
          isOpen={isColumnModalOpen}
          onClose={() => setIsColumnModalOpen(false)}
          appliedColumns={derivedAppliedColumns}
          applyColumns={(cols) => {
            manageColumns.onApply(cols);
            setIsColumnModalOpen(false);
          }}
          onReset={manageColumns.onReset}
        />
      )}
    </DataViewInternalContext.Provider>
  );
}

export default LwDataView;
