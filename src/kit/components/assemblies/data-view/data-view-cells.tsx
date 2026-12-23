/**
 * `LwDataView` record items (D31): builds each cell from `item[column.key]` by the
 * column's `cell` spec (value `type`, or a `control`). Internal to the data-view unit — pages pass `items` + `columns`.
 */
import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
} from '@patternfly/react-core';
import RhUiQuestionMarkCircleIcon from '@patternfly/react-icons/dist/esm/icons/rh-ui-question-mark-circle-icon';
import type { TdProps, ThProps } from '@patternfly/react-table';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useSyncExternalStore, type ComponentType, type ReactNode } from 'react';

import {
  componentsConfig,
  getLwDataViewDefaults,
  getLwEcosystemIcon,
  toLwStatus,
  type LwStatus,
} from 'kit/components/components.config';
import { LwButton } from 'kit/components/primitives/button/button';
import { LwIcon } from 'kit/components/primitives/icon/icon';
import { LwLabel } from 'kit/components/primitives/label/label';
import type { LwPopoverProps } from 'kit/components/primitives/popover/popover';
import { LwSkeleton } from 'kit/components/primitives/skeleton/skeleton';
import { LwSwitch } from 'kit/components/primitives/switch/switch';
import { LwTooltip } from 'kit/components/primitives/tooltip/tooltip';

export type LwDataViewCellType =
  'text' | 'number' | 'statusLabel' | 'statusCounts' | 'link' | 'list' | 'timestamp';

dayjs.extend(relativeTime);

/**
 * One entry of a `list` cell: plain text, or text with the value a click copies
 * (rendered as a copy label, `LwLabel copy`).
 */
export type LwDataViewListEntry = string | { text: string; copy?: string };

/** Popover content a record supplies for a column's status label (`popover` field). */
export type LwDataViewStatusPopover = Omit<LwPopoverProps, 'hasTrigger'>;

/**
 * A status glyph a record puts after a cell's value (`indicator` field, D52): the status
 * registry's icon in its `paint.icon` colour, `label` as the accessible name, `tooltip`
 * (default: `label`) on hover / focus. E.g. a retention warning beside a created date.
 */
export type LwDataViewIndicator = { status: string; label: string; tooltip?: ReactNode };

/** A record: display values keyed by column `key`, plus a stable `id`. */
export type LwDataViewItem = { id: string } & Record<string, unknown>;

/**
 * What activating a `link` opens — it decides the link's ARIA, not its look.
 * Unset: navigation (no extra ARIA). `'drawer'`: `aria-expanded` from `selectedItemId`.
 * `'dialog'`: `aria-haspopup="dialog"`. Opening something requires `label` (the
 * record field with the accessible name), so "Connect" never ships unqualified.
 */
export type LwDataViewLinkOpens =
  { opens?: undefined; label?: string } | { opens: 'drawer' | 'dialog'; label: string };

/**
 * Header help for a column: a sentence, or term / description pairs (e.g. what each
 * security level means). Plain data, so a column catalog stays a `.ts` file.
 */
export type LwDataViewColumnHelp = string | { term: string; description: string }[];

/**
 * A **value cell**: the record's value for the column (`item[key]`), rendered by `type`
 * (default text). The other string fields name more record fields: `detail` (secondary
 * line), `status` (label after the value), `icon` (raw
 * ecosystem value; its registry icon shows before the value), `popover` (content for the
 * status label), `indicator` (an `LwDataViewIndicator`: status glyph with a tooltip after
 * the value), `label` (accessible name for a `link`).
 */
export type LwDataViewValueCell = {
  type?: LwDataViewCellType;
  detail?: string;
  status?: string;
  icon?: string;
  popover?: string;
  indicator?: string;
  /** A control under the value and its detail, in the same cell. */
  action?: LwDataViewAction;
  control?: undefined;
} & LwDataViewLinkOpens;

/**
 * A **control**: an affordance the column defines (same text and rules on every row),
 * not a value the record holds. The record supplies only per-row facts — the accessible
 * name, a switch's on / off, whether this row's control is busy or disabled. String
 * fields name record fields (as everywhere in D31); `text` and `is*` are literal.
 *
 * - `link` — activates `onItemSelect(item, key)`; `opens` sets its ARIA, and opening
 *   something requires `label` (the record field with the accessible name).
 * - `button` — a small secondary `LwButton`; its text is the record's `label` field;
 *   activates `onItemSelect(item, key)`; `opens` sets its ARIA.
 * - `icon` — an icon-only plain `LwButton` (PF's row-action pattern, e.g. download /
 *   delete); the record's `label` field is its accessible name, and a row without one
 *   shows no button; activates `onItemSelect(item, key)`.
 * - `switch` — record value `true` / `false` (empty → `—`, no switch); `onItemToggle`.
 */
export type LwDataViewControl =
  | {
      kind: 'link';
      text: string;
      opens: 'drawer' | 'dialog';
      label: string;
    }
  | { kind: 'link'; text: string; opens?: undefined; label?: string }
  | {
      kind: 'button';
      /** Record field: the button's text, which is also its accessible name ("Connect to Java Remediated"). */
      label: string;
      opens?: 'drawer' | 'dialog';
      /** Glyph before the text — an icon component (e.g. PF `CodeIcon`). */
      icon?: ComponentType;
    }
  | {
      kind: 'icon';
      /** Record field: the button's accessible name ("Delete report.json"); empty → no button. */
      label: string;
      /** The glyph (e.g. PF `TrashIcon`). */
      icon: ComponentType;
      opens?: 'drawer' | 'dialog';
      /** Literal: every row's button is disabled (e.g. while a delete is in flight). */
      isDisabled?: boolean;
      /** Record field: `true` disables this row's button. */
      disabled?: string;
    }
  | {
      kind: 'switch';
      label: string;
      /** Literal: every row's switch is loading (skeleton). */
      isBusy?: boolean;
      /** Literal: every row's switch is disabled. */
      isDisabled?: boolean;
      /** Record field: `true` while this row's value loads (skeleton). */
      busy?: string;
      /** Record field: `true` disables this row's switch. */
      disabled?: string;
    };

/**
 * A control inside a value cell, on its own line under the value and its detail (e.g.
 * Connect under a repository name). `key` is what `onItemSelect` / `onItemToggle` report,
 * so it stays distinct from the cell's own link.
 */
export type LwDataViewAction = LwDataViewControl & { key: string };

/** A **control cell** — the column's `control`, shown on every row. */
export type LwDataViewControlCell = { control: LwDataViewControl };

/** What each row shows for a column: a value cell (default: text of `item[key]`) or a control cell. */
export type LwDataViewCell = LwDataViewValueCell | LwDataViewControlCell;

/**
 * `LwDataView` column. `header` is the column header; `cell` is what each row shows.
 * `props` are PF `Th` props plus a Lightwell-owned `isSortable` opt-in. Columns are
 * **not** sortable by default — a half-working sort (client-side only, against a
 * server-paginated dataset) silently produces wrong cross-page ordering. Set
 * `props.isSortable: true` only once the call site can guarantee correct ordering —
 * a fully resident dataset, or an `onSortChange` wired to re-fetch sorted data.
 */
export type LwDataViewTh = {
  /** Header content (PF `Th` children); a string also names the column for help and stacked layouts. */
  header: ReactNode;
  /**
   * Stable identifier: the record field for `items` (D31), and the
   * `manageColumns.columns` correlation key.
   */
  key?: string;
  /** What each row shows (with `items`). Default: the record's value as text. */
  cell?: LwDataViewCell;
  /** Header help (sentence or term / description pairs), shown from a help button in the header. */
  help?: LwDataViewColumnHelp;
  /** Pin from the start edge; the kit computes offsets and the trailing border. */
  isSticky?: boolean;
  /** `false` → skipped (with `items`), so one catalog can feed `columns` and `manageColumns`. */
  isShown?: boolean;
  props?: ThProps & {
    /**
     * `true` opts this column in to automatic sort injection. Omit (or `false`) to
     * leave the header unsortable. Stripped before PF sees the column definition.
     */
    isSortable?: boolean;
    /** First-click direction for this sortable column (PF `defaultDirection`); default `'asc'`. */
    defaultSortDirection?: 'asc' | 'desc';
  };
};

/** The column's value cell, or `undefined` for a control cell. */
const valueCellOf = (column: LwDataViewTh): LwDataViewValueCell | undefined =>
  column.cell?.control ? undefined : ((column.cell ?? {}) as LwDataViewValueCell);

export type LwDataViewItemSelect<T extends LwDataViewItem> = {
  /** `link` cells and controls: the record and the column `key` of the activated link. */
  onItemSelect?: (item: T, key: string) => void;
  isItemSelectable?: (item: T) => boolean;
  selectedItemId?: string;
  /** `switch` controls: the record, the new state and the column `key`. */
  onItemToggle?: (item: T, checked: boolean, key: string) => void;
  /** `list` cells: which rows show every entry (kit-owned; cells subscribe per row). */
  expansion: LwDataViewExpansion;
};

/**
 * Rows whose `list` cells show every entry. A store, not React state on the table:
 * each list cell subscribes to its own row, so a toggle re-renders that row's list
 * cells only — the rows (and every PF `Td`) stay as they are.
 */
export type LwDataViewExpansion = {
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createDataViewExpansion(): LwDataViewExpansion {
  const expanded = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    has: (id) => expanded.has(id),
    toggle: (id) => {
      if (!expanded.delete(id)) expanded.add(id);
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const EMPTY = '—';
const STATUS_ORDER = Object.keys(componentsConfig.status);

const isEmpty = (value: unknown): boolean =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0);

const text = (value: unknown): string => (isEmpty(value) ? EMPTY : String(value));

const statusRank = (value: unknown): number => {
  const status = typeof value === 'string' ? toLwStatus(value) : undefined;
  return status ? STATUS_ORDER.indexOf(status) : STATUS_ORDER.length;
};

/** Values a column's decoration fields (`icon`, `status`, `popover`, `detail`) read off a record. */
type CellDecoration = {
  /** Rendered control for the cell's `action`, last in the stack. */
  action?: ReactNode;
  detail?: unknown;
  status?: unknown;
  icon?: unknown;
  popover?: unknown;
  indicator?: unknown;
};

/** The value, its secondary line (clamped, full text in a tooltip) and its action, stacked. */
const withDetail = (main: ReactNode, detail: unknown, action?: ReactNode): ReactNode =>
  isEmpty(detail) && action == null ? (
    main
  ) : (
    <span className='lw-c-data-view__cell-stack'>
      {main}
      {isEmpty(detail) ? null : (
        <LwTooltip content={String(detail)}>
          <span className='lw-c-data-view__detail' tabIndex={0}>
            {String(detail)}
          </span>
        </LwTooltip>
      )}
      {action}
    </span>
  );

/** Types whose renderer stacks `detail` (and `action`) itself. */
const STACKING_TYPES = new Set<LwDataViewCellType | undefined>([
  undefined,
  'text',
  'number',
  'statusLabel',
  'statusCounts',
  'timestamp',
]);

const listEntries = (value: unknown): LwDataViewListEntry[] =>
  (Array.isArray(value) ? value : isEmpty(value) ? [] : [value]).filter(
    (entry): entry is LwDataViewListEntry =>
      typeof entry === 'string' || (typeof entry === 'object' && entry != null && 'text' in entry),
  );

const entryText = (entry: LwDataViewListEntry): string =>
  typeof entry === 'string' ? entry : entry.text;

const renderEntry = (entry: LwDataViewListEntry): ReactNode =>
  typeof entry !== 'string' && entry.copy != null ? (
    <LwLabel copy={entry.copy}>{entry.text}</LwLabel>
  ) : (
    entryText(entry)
  );

/**
 * A `list` cell: the first entry, then the rest when the row is expanded. Every list
 * cell in a row shares the row's expanded state; the toggle sits in the row's first
 * list cell with more than one entry (`hasToggle`), so one control opens them all.
 */
function renderList<T extends LwDataViewItem>(
  value: unknown,
  item: T,
  select: LwDataViewItemSelect<T>,
  hasToggle: boolean,
): ReactNode {
  const entries = listEntries(value);
  if (entries.length === 0) return EMPTY;
  if (entries.length === 1) return renderEntry(entries[0]);
  return (
    <ListCell entries={entries} id={item.id} expansion={select.expansion} hasToggle={hasToggle} />
  );
}

function ListCell({
  entries,
  id,
  expansion,
  hasToggle,
}: {
  entries: LwDataViewListEntry[];
  id: string;
  expansion: LwDataViewExpansion;
  hasToggle: boolean;
}) {
  const isExpanded = useSyncExternalStore(expansion.subscribe, () => expansion.has(id));
  const [first, ...rest] = entries;
  return (
    <span className='lw-c-data-view__list'>
      <span className='lw-c-data-view__list-head'>
        {renderEntry(first)}
        {hasToggle ? (
          <LwButton
            variant='link'
            isInline
            aria-expanded={isExpanded}
            onClick={() => expansion.toggle(id)}
          >
            {isExpanded ? 'hide' : `${rest.length} more`}
          </LwButton>
        ) : null}
      </span>
      {isExpanded
        ? rest.map((entry, index) => (
            <span key={`${entryText(entry)}-${index}`}>{renderEntry(entry)}</span>
          ))
        : null}
    </span>
  );
}

/** Index of the row's first `list` column with more than one entry (it holds the toggle). */
const listToggleIndex = (columns: LwDataViewTh[], item: LwDataViewItem): number =>
  columns.findIndex(
    (column) =>
      valueCellOf(column)?.type === 'list' &&
      column.key != null &&
      listEntries(item[column.key]).length > 1,
  );

// One formatter for every row: `toLocaleString` with options builds a new
// `Intl.DateTimeFormat` per call, the most expensive step of a timestamp cell.
const UTC_FORMAT = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

/**
 * A `timestamp` cell: relative time ("3 days ago") in PF Timestamp markup, the exact
 * time (UTC) in a tooltip. PF's own `Timestamp tooltip` mounts a Popper per row; the
 * markup is PF's, the tooltip is `LwTooltip`, which mounts on first hover / focus.
 */
function renderTimestamp(value: unknown): ReactNode {
  if (isEmpty(value)) return EMPTY;
  const date = new Date(value as string | number | Date);
  if (Number.isNaN(date.getTime())) return text(value);
  const exact = `${UTC_FORMAT.format(date)} UTC`;
  return (
    <LwTooltip content={exact}>
      <span className='pf-v6-c-timestamp pf-m-help-text' tabIndex={0}>
        <time className='pf-v6-c-timestamp__text' dateTime={date.toISOString()}>
          {dayjs(date).fromNow()}
        </time>
      </span>
    </LwTooltip>
  );
}

/** A `statusCounts` value's non-zero entries, in status-registry order. */
const statusCountEntries = (value: unknown): [LwStatus, number][] =>
  value != null && typeof value === 'object'
    ? Object.entries(value as Record<string, unknown>)
        .map(([key, count]) => [toLwStatus(key), count] as const)
        .filter((entry): entry is [LwStatus, number] => entry[0] != null && Number(entry[1]) > 0)
        .sort(([a], [b]) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b))
    : [];

/**
 * A `statusCounts` cell: one status glyph and count per non-zero entry (e.g. CVE fixes by
 * severity), the status label in a tooltip. Value: `{ [status]: count }`.
 */
function renderStatusCounts(value: unknown): ReactNode {
  const entries = statusCountEntries(value);
  if (entries.length === 0) return EMPTY;
  return (
    <span className='lw-c-data-view__status-counts'>
      {entries.map(([status, count]) => {
        const { icon: Glyph, label, paint } = componentsConfig.status[status];
        return (
          <LwTooltip key={status} content={label ?? status}>
            <span
              className='lw-c-data-view__status-count'
              tabIndex={0}
              aria-label={`${label ?? status}: ${count}`}
            >
              {Glyph ? (
                <LwIcon size='sm'>
                  <Glyph style={paint?.icon ? { color: paint.icon } : undefined} />
                </LwIcon>
              ) : null}
              {count.toLocaleString()}
            </span>
          </LwTooltip>
        );
      })}
    </span>
  );
}

/** One value rendered by its cell type (everything but `link`, which needs a record). */
function renderValue(
  type: LwDataViewCellType | undefined,
  value: unknown,
  decoration: CellDecoration = {},
): ReactNode {
  const body = renderValueBody(type, value, decoration);
  return decoration.action == null || STACKING_TYPES.has(type)
    ? body
    : withDetail(body, undefined, decoration.action);
}

function renderValueBody(
  type: LwDataViewCellType | undefined,
  value: unknown,
  { action, detail, status, icon, popover, indicator }: CellDecoration,
): ReactNode {
  switch (type) {
    case 'number':
      return withDetail(
        typeof value === 'number' ? value.toLocaleString() : text(value),
        detail,
        action,
      );
    case 'timestamp':
      return decorate(renderTimestamp(value), { action, detail, status, icon, popover, indicator });
    case 'statusCounts':
      return withDetail(renderStatusCounts(value), detail, action);
    case 'statusLabel':
      return isEmpty(value)
        ? EMPTY
        : withDetail(
            <LwLabel
              status={String(value)}
              popover={popover as LwDataViewStatusPopover | undefined}
            />,
            detail,
            action,
          );
    default:
      return decorate(text(value), { action, detail, status, icon, popover, indicator });
  }
}

const isIndicator = (value: unknown): value is LwDataViewIndicator =>
  value != null &&
  typeof value === 'object' &&
  typeof (value as LwDataViewIndicator).status === 'string' &&
  typeof (value as LwDataViewIndicator).label === 'string';

/**
 * An `indicator`: the status's registry glyph in a plain circle button (`LwTooltip`'s
 * default trigger), named by `label`, explained by `tooltip` (D52).
 */
function renderIndicator({ status, label, tooltip }: LwDataViewIndicator): ReactNode {
  const look = toLwStatus(status);
  const { icon: Glyph, paint } = look ? componentsConfig.status[look] : {};
  return (
    <LwTooltip
      content={tooltip ?? label}
      triggerProps={{
        'aria-label': label,
        children: Glyph ? (
          <LwIcon>
            <Glyph style={paint?.icon ? { color: paint.icon } : undefined} />
          </LwIcon>
        ) : undefined,
      }}
    />
  );
}

/**
 * The value with its decorations: registry icon before it, status label (with the
 * record's popover) and indicator glyph after it, `detail` as a secondary line under the row.
 */
function decorate(
  main: ReactNode,
  { action, detail, status, icon, popover, indicator }: CellDecoration,
): ReactNode {
  const Glyph = isEmpty(icon) ? undefined : getLwEcosystemIcon(String(icon));
  const hasIndicator = isIndicator(indicator);
  const inline =
    Glyph || !isEmpty(status) || hasIndicator ? (
      <span className='lw-c-data-view__cell-inline'>
        {Glyph ? (
          <LwIcon size='xl' className='lw-c-data-view__cell-icon'>
            <Glyph />
          </LwIcon>
        ) : null}
        {main}
        {isEmpty(status) ? null : (
          <LwLabel
            status={String(status)}
            popover={popover as LwDataViewStatusPopover | undefined}
          />
        )}
        {hasIndicator ? renderIndicator(indicator) : null}
      </span>
    ) : (
      main
    );
  return withDetail(inline, detail, action);
}

function renderCell<T extends LwDataViewItem>(
  column: LwDataViewTh,
  item: T,
  select: LwDataViewItemSelect<T>,
  hasListToggle = false,
): ReactNode {
  const key = column.key ?? '';
  if (column.cell?.control) return renderControl(column.cell.control, item, key, select);

  const cell = valueCellOf(column) ?? {};
  const field = (name?: string) => (name != null ? item[name] : undefined);
  const value = field(column.key);
  const action = cell.action ? renderControl(cell.action, item, cell.action.key, select) : null;
  const decoration: CellDecoration = {
    action: action === EMPTY ? null : action,
    detail: field(cell.detail),
    status: field(cell.status),
    icon: field(cell.icon),
    popover: field(cell.popover),
    indicator: field(cell.indicator),
  };

  if (cell.type === 'list') {
    return decorate(renderList(value, item, select, hasListToggle), decoration);
  }
  if (cell.type !== 'link') return renderValue(cell.type, value, decoration);

  const label = field(cell.label);
  const link =
    select.onItemSelect && (select.isItemSelectable?.(item) ?? true) ? (
      <LwButton
        variant='link'
        isInline
        className='lw-c-data-view__link'
        aria-label={isEmpty(label) ? undefined : String(label)}
        {...linkAriaOf(cell.opens, select.selectedItemId === item.id)}
        onClick={() => select.onItemSelect?.(item, key)}
      >
        {text(value)}
      </LwButton>
    ) : (
      text(value)
    );
  return decorate(link, decoration);
}

function linkAriaOf(opens: 'drawer' | 'dialog' | undefined, isExpanded: boolean) {
  if (opens === 'drawer') return { 'aria-expanded': isExpanded };
  if (opens === 'dialog') return { 'aria-haspopup': 'dialog' as const };
  return {};
}

function renderControl<T extends LwDataViewItem>(
  control: LwDataViewControl,
  item: T,
  key: string,
  select: LwDataViewItemSelect<T>,
): ReactNode {
  const label = control.label != null ? item[control.label] : undefined;
  const ariaLabel = isEmpty(label) ? undefined : String(label);

  if (control.kind === 'switch') {
    if (control.isBusy || (control.busy != null && item[control.busy] === true)) {
      return <LwSkeleton className='lw-c-data-view__switch-skeleton' screenreaderText='Loading' />;
    }
    const value = item[key];
    if (isEmpty(value)) return EMPTY;
    const isRowDisabled = control.disabled != null && item[control.disabled] === true;
    return (
      <LwSwitch
        id={`lw-data-view-control-${key}-${item.id}`}
        aria-label={ariaLabel}
        isChecked={value === true}
        isDisabled={control.isDisabled === true || isRowDisabled || !select.onItemToggle}
        onChange={(_event, checked) => select.onItemToggle?.(item, checked, key)}
      />
    );
  }

  if (control.kind === 'icon') {
    // A row action this row doesn't offer: no button, and no dash in an actions column.
    if (isEmpty(label) || !select.onItemSelect || !(select.isItemSelectable?.(item) ?? true)) {
      return null;
    }
    const Glyph = control.icon;
    const isRowDisabled = control.disabled != null && item[control.disabled] === true;
    return (
      <LwButton
        variant='plain'
        aria-label={ariaLabel}
        icon={<Glyph />}
        isDisabled={control.isDisabled === true || isRowDisabled}
        {...linkAriaOf(control.opens, select.selectedItemId === item.id)}
        onClick={() => select.onItemSelect?.(item, key)}
      />
    );
  }

  if (!select.onItemSelect || !(select.isItemSelectable?.(item) ?? true)) return EMPTY;
  const aria = linkAriaOf(control.opens, select.selectedItemId === item.id);

  if (control.kind === 'button') {
    if (isEmpty(label)) return EMPTY;
    const Glyph = control.icon;
    return (
      <LwButton
        variant='secondary'
        icon={Glyph ? <Glyph /> : undefined}
        {...aria}
        onClick={() => select.onItemSelect?.(item, key)}
      >
        {String(label)}
      </LwButton>
    );
  }

  return (
    <LwButton
      variant='link'
      isInline
      className='lw-c-data-view__link'
      aria-label={ariaLabel}
      {...aria}
      onClick={() => select.onItemSelect?.(item, key)}
    >
      {control.text}
    </LwButton>
  );
}

/** A record's orderable value for a column: status rank, number, or text. */
export function sortValueOf(column: LwDataViewTh, item: LwDataViewItem): string | number {
  const value = column.key != null ? item[column.key] : undefined;
  const type = valueCellOf(column)?.type;
  if (type === 'statusLabel') return statusRank(value);
  if (type === 'statusCounts') {
    return statusCountEntries(value).reduce((total, [, count]) => total + count, 0);
  }
  if (type === 'list') {
    const [first] = listEntries(value);
    return first ? entryText(first) : '';
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return Number(value);
  return isEmpty(value) ? '' : String(value);
}

/** PF wrap modifier: cells with a secondary line or an action wrap, the rest stay one line. */
const modifierOf = (column: LwDataViewTh): TdProps['modifier'] => {
  const cell = valueCellOf(column);
  return cell?.detail != null || cell?.action != null ? 'wrap' : 'nowrap';
};

type StickyProps = Pick<
  ThProps,
  'isStickyColumn' | 'stickyMinWidth' | 'stickyLeftOffset' | 'hasRightBorder'
>;

/**
 * Visible columns (`isShown !== false`) with sticky props resolved: each sticky column
 * is offset by the widths of the sticky columns before it; the last one gets the border.
 * Returns the per-column sticky props too, for the matching cells.
 */
export function resolveColumns<C extends LwDataViewTh>(
  columns: C[],
): { columns: C[]; sticky: (StickyProps | undefined)[] } {
  const visible = columns.filter((column) => column.isShown !== false);
  const defaultWidth = getLwDataViewDefaults().stickyMinWidth ?? '13.75rem';
  const lastSticky = visible.map((column) => column.isSticky === true).lastIndexOf(true);
  const offsets: string[] = [];
  const sticky = visible.map((column, index) => {
    if (column.isSticky !== true) return undefined;
    const width = (column.props?.stickyMinWidth as string | undefined) ?? defaultWidth;
    const props: StickyProps = {
      isStickyColumn: true,
      stickyMinWidth: width,
      stickyLeftOffset: offsets.length > 0 ? `calc(${offsets.join(' + ')})` : undefined,
      hasRightBorder: index === lastSticky,
    };
    offsets.push(width);
    return props;
  });
  return {
    columns: visible.map((column, index) =>
      sticky[index] ? { ...column, props: { ...column.props, ...sticky[index] } } : column,
    ),
    sticky,
  };
}

/**
 * Rows (`LwDataViewTr` shape) from records × resolved columns. `LwDataView` sorts and
 * pages the records first (by `sortValueOf`), so this only runs for the rows on screen.
 */
export function buildItemRows<T extends LwDataViewItem>(
  items: T[],
  columns: LwDataViewTh[],
  sticky: (StickyProps | undefined)[],
  select: LwDataViewItemSelect<T>,
) {
  const hasList = columns.some((column) => valueCellOf(column)?.type === 'list');
  return items.map((item) => {
    const toggleAt = hasList ? listToggleIndex(columns, item) : -1;
    return {
      id: item.id,
      row: columns.map((column, index) => ({
        cell: renderCell(column, item, select, index === toggleAt),
        props: {
          dataLabel: typeof column.header === 'string' ? column.header : undefined,
          modifier: modifierOf(column),
          ...sticky[index],
        },
      })),
    };
  });
}

const helpContent = (help: LwDataViewColumnHelp): ReactNode =>
  typeof help === 'string' ? (
    help
  ) : (
    <DescriptionList>
      {help.map(({ term, description }) => (
        <DescriptionListGroup key={term}>
          <DescriptionListTerm>{term}</DescriptionListTerm>
          <DescriptionListDescription>{description}</DescriptionListDescription>
        </DescriptionListGroup>
      ))}
    </DescriptionList>
  );

/**
 * Header cell + props for a column with `help`. Same markup and classes as PF `Th info`
 * (`pf-m-help`, column-help, plain help button), with the tooltip from `LwTooltip`, so
 * header help gets whatever the kit tooltip does (including any mount deferral). A sortable
 * header uses PF `info` instead — PF places the help beside the sort button, and the
 * kit must not nest a help button inside it.
 */
export function withColumnHelp(
  column: Pick<LwDataViewTh, 'header' | 'help'>,
  isSortable: boolean,
): { cell: ReactNode; props: Partial<ThProps> } {
  if (column.help == null) return { cell: column.header, props: {} };
  const name = typeof column.header === 'string' ? column.header : undefined;
  const ariaLabel = name ? `More information about ${name}` : 'More information';
  const tooltipProps = typeof column.help === 'string' ? {} : { isContentLeftAligned: true };
  if (isSortable) {
    return {
      cell: column.header,
      props: {
        info: { tooltip: helpContent(column.help), tooltipProps, ariaLabel },
      },
    };
  }
  return {
    cell: (
      <div className='pf-v6-c-table__column-help'>
        <span className='pf-v6-c-table__text'>{column.header}</span>
        <span className='pf-v6-c-table__column-help-action'>
          <LwTooltip
            content={helpContent(column.help)}
            {...tooltipProps}
            triggerProps={{
              'aria-label': ariaLabel,
              hasNoPadding: true,
              children: <RhUiQuestionMarkCircleIcon />,
            }}
          />
        </span>
      </div>
    ),
    props: { className: 'pf-m-help' },
  };
}
