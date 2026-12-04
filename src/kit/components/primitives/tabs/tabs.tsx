import { Tabs, type TabsProps } from '@patternfly/react-core';
import { createElement } from 'react';

import { getLwTabsDefaults, mergeClassNames } from 'kit/components/components.config';
import './tabs.css';

/** Owned slots + PF `Tabs` passthrough — `className` / `style` / rest merge onto the Tabs root. */
export type LwTabsProps = TabsProps;

/**
 * Kit **primitive** — configured PF `Tabs`.
 * Logic harness, not a DOM wrap: root = `Tabs`; call-site props win via merge.
 * Defaults live in `components.config.ts` → `componentsConfig.tabs`.
 *
 * Portal safety: `mountOnEnter` alone keeps hidden panels in the DOM, so any
 * `Dropdown` portal inside stays open and pins to the viewport. When `mountOnEnter`
 * is true and `unmountOnExit` is unset, kit defaults it to true (opt out with
 * `unmountOnExit={false}`).
 */
export function LwTabs({
  className,
  style,
  mountOnEnter,
  unmountOnExit,
  children,
  ...rest
}: LwTabsProps) {
  const defaults = getLwTabsDefaults();
  const resolvedUnmountOnExit = mountOnEnter && unmountOnExit === undefined ? true : unmountOnExit;

  const mergedClassName = mergeClassNames('lw-c-tabs', defaults.className, className);
  const mergedStyle = { ...(defaults.style as object), ...(style as object) } as typeof style;

  const props = {
    ...defaults,
    ...rest,
    mountOnEnter,
    unmountOnExit: resolvedUnmountOnExit,
    className: mergedClassName,
    style: mergedStyle,
    children,
  } as unknown as TabsProps;

  return createElement(Tabs, props);
}

export default LwTabs;
