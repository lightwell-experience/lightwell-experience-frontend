import { Tab, TabTitleText, Tabs, type TabProps, type TabsProps } from '@patternfly/react-core';
import type { ReactNode } from 'react';

import {
  getLwTabsDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
import './tabs.css';

/** One tab when using slot-build `items` (not children passthrough). */
export type LwTabsItem = {
  /** PF `eventKey` — unique across items. */
  eventKey: string | number;
  /** Tab label. Strings are wrapped in `TabTitleText`; nodes pass through. */
  title: ReactNode;
  /** Panel content — PF `Tabs` renders it in the tab's `TabContent`. */
  content: ReactNode;
  isDisabled?: boolean;
  /** PF `isHidden` — keep conditional tabs in one list instead of spreading arrays. */
  isHidden?: boolean;
  ouiaId?: string;
  /** Remaining PF `Tab` knobs (e.g. `aria-label`, `className`). */
  tabProps?: Partial<Omit<TabProps, 'eventKey' | 'title' | 'children' | 'ref'>>;
};

type LwTabsOwnedProps = {
  /**
   * Slot build: descriptors → `Tab`s with their content. PF `Tabs` renders the
   * panels (ids, `hidden`, aria wiring, mount / unmount). Ignored when `children`
   * is provided.
   */
  items?: LwTabsItem[];
  /** Fires with the selected `eventKey`. */
  onSelect?: (eventKey: string | number) => void;
  /** Passthrough: caller owns the `Tab` interior. Wins over `items`. */
  children?: TabsProps['children'];
};

/** Owned slots + PF `Tabs` passthrough. */
export type LwTabsProps = LwTabsOwnedProps & Omit<TabsProps, 'children' | 'onSelect' | 'ref'>;

/**
 * Kit **primitive** — configured PF `Tabs`.
 *
 * One base unit: host = `Tabs`; `Tab` stays inside the harness (Tabs' own child
 * contract). PF `Tabs` already renders each tab's panel as a sibling `TabContent`,
 * so the kit does not build panels, refs or `hidden` state itself.
 *
 * Lightwell baseline (`componentsConfig.tabs`): `unmountOnExit` — hidden panels
 * leave the DOM, so Dropdown / Select poppers anchored in them cannot pin to the
 * viewport top. Opt out with `unmountOnExit={false}` when a tab must keep state.
 *
 * Cascade for interior:
 *   1. `children` → passthrough
 *   2. `items` → `Tab`s with content
 *   3. neither → empty tab list
 */
export function LwTabs({ items, onSelect, children, className, ...rest }: LwTabsProps) {
  const tabsProps = mergeComponentProps(getLwTabsDefaults(), {
    ...rest,
    className: mergeClassNames('lw-c-tabs', className),
  });

  const interior =
    children ??
    (items ?? []).map(({ eventKey, title, content, isDisabled, isHidden, ouiaId, tabProps }) => (
      <Tab
        key={eventKey}
        eventKey={eventKey}
        title={typeof title === 'string' ? <TabTitleText>{title}</TabTitleText> : title}
        isDisabled={isDisabled}
        isHidden={isHidden}
        ouiaId={ouiaId}
        {...tabProps}
      >
        {content}
      </Tab>
    ));

  return (
    <Tabs {...tabsProps} onSelect={onSelect ? (_event, key) => onSelect(key) : undefined}>
      {interior}
    </Tabs>
  );
}

export default LwTabs;
