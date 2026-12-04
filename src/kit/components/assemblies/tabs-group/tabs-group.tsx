import {
  Tab,
  TabContent,
  TabContentBody,
  type TabContentProps,
  type TabProps,
  type TabsProps,
} from '@patternfly/react-core';
import { createElement, createRef, useMemo, type ReactNode } from 'react';

import { getLwTabsDefaults, mergeClassNames } from 'kit/components/components.config';
import { LwTabs as LwTabsPrimitive } from 'kit/components/primitives';
import './tabs-group.css';

export type LwTabsGroupItem = {
  /** PF Tabs eventKey — must be unique across items. */
  eventKey: string | number;
  /** Tab header — usually <TabTitleText>. */
  title: ReactNode;
  /** Panel content rendered in TabContentBody. */
  content: ReactNode;
  isDisabled?: boolean;
  ouiaId?: string;
  /** Optional TabContent id for a11y. */
  id: string;
  tabProps?: Partial<
    Omit<TabProps, 'eventKey' | 'title' | 'isDisabled' | 'ouiaId' | 'tabContentRef'>
  >;
  tabContentProps?: Partial<Omit<TabContentProps, 'eventKey' | 'children' | 'ref'>>;
};

type LwTabsGroupOwnedProps = {
  /** Slot build: descriptors → Tabs + TabContents. Ignored when children provided. */
  items?: LwTabsGroupItem[];
  /** Controlled active tab. */
  activeKey?: TabsProps['activeKey'];
  /** Fires with the selected eventKey. */
  onSelect?: (eventKey: string | number) => void;
  /** Passthrough: caller owns Tabs/Tab interior. Wins over items. */
  children?: ReactNode;
  /** TabContentBody hasPadding. Default true. */
  hasPadding?: boolean;
};

/** Owned slots + PF Tabs passthrough (excluding activeKey/onSelect/children which kit owns). */
export type LwTabsGroupProps = LwTabsGroupOwnedProps &
  Omit<TabsProps, 'activeKey' | 'onSelect' | 'children'>;

/**
 * Kit **assembly** — Tabs + TabContent coordination.
 *
 * Multi-region: owns Tabs header + TabContent panels + refs/hidden/mount wiring.
 * Call sites hydrate with domain items (hydrate, don't implement) — kit handles
 * portal safety (mountOnEnter+unmountOnExit) and a11y refs centrally so Dropdown
 * portals in hidden tabs don't pin to viewport.
 *
 * Cascade:
 *  1. `children` → passthrough to primitive LwTabs (custom layouts)
 *  2. `items` → build Tabs + TabContents
 *  3. neither → minimal shell
 */
export function LwTabsGroup({
  items,
  activeKey,
  onSelect,
  children,
  hasPadding = true,
  mountOnEnter = false,
  unmountOnExit = false,
  className,
  style,
  ...rest
}: LwTabsGroupProps) {
  const defaults = getLwTabsDefaults();

  // Passthrough mode — custom Tabs interior (e.g. PackageDetails with conditional TabContents)
  if (children) {
    return createElement(LwTabsPrimitive, {
      ...(defaults as object),
      ...rest,
      activeKey,
      onSelect: onSelect ? (_e: unknown, k: string | number) => onSelect(k) : undefined,
      mountOnEnter,
      unmountOnExit,
      className: mergeClassNames(
        'lw-c-tabs',
        (defaults as { className?: string }).className,
        className,
      ),
      style: {
        ...((defaults as { style?: object }).style as object),
        ...(style as object),
      } as typeof style,
      children,
    } as unknown as TabsProps);
  }

  if (!items?.length) {
    return null;
  }

  // Stable refs keyed by eventKey — PF Tabs needs tabContentRef per Tab
  // Use a ref store so inline `items` literals (new array each render) don't
  // recreate all refs and lose focus. Refs are created lazily and kept stable.
  const refsStore = useMemo(
    () => ({}) as Record<string | number, React.RefObject<HTMLElement>>,
    [],
  );
  for (const item of items) {
    if (!refsStore[item.eventKey]) {
      refsStore[item.eventKey] = createRef<HTMLElement>();
    }
  }
  const refs = refsStore;

  const handleSelect = (_e: unknown, key: string | number) => onSelect?.(key);

  return (
    <>
      <LwTabsPrimitive
        {...(rest as object)}
        activeKey={activeKey}
        onSelect={handleSelect as TabsProps['onSelect']}
        mountOnEnter={mountOnEnter}
        unmountOnExit={unmountOnExit}
        className={mergeClassNames('lw-c-tabs', className)}
        style={style}
      >
        {items.map((item) => (
          <Tab
            key={String(item.eventKey)}
            eventKey={item.eventKey}
            title={item.title}
            tabContentRef={refs[item.eventKey]}
            ouiaId={item.ouiaId}
            isDisabled={item.isDisabled}
            {...item.tabProps}
          />
        ))}
      </LwTabsPrimitive>
      {items.map((item) => {
        const isActive = activeKey === item.eventKey;
        // Mount/unmount semantics: don't keep hidden panels in DOM so Dropdown
        // Popper anchors inside them don't pin to viewport when Tab is hidden.
        if ((mountOnEnter || unmountOnExit) && !isActive) {
          return null;
        }
        return (
          <TabContent
            key={String(item.eventKey)}
            eventKey={item.eventKey}
            id={item.id ?? `lw-tabs-panel-${String(item.eventKey)}`}
            ref={refs[item.eventKey] as unknown as React.Ref<HTMLElement>}
            hidden={!isActive}
            {...item.tabContentProps}
          >
            <TabContentBody hasPadding={hasPadding}>{item.content}</TabContentBody>
          </TabContent>
        );
      })}
    </>
  );
}

export default LwTabsGroup;
