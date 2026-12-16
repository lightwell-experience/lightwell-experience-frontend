import { Label, type LabelProps } from '@patternfly/react-core';

import {
  getLwLabelDefaults,
  getLwStatus,
  mergeClassNames,
  mergeComponentProps,
  type LwStatusValue,
} from 'kit/components/components.config';
import { LwPopover, type LwPopoverProps } from '../popover/popover';
import './label.css';

/** Shared status (`status` in `components.config.ts`) → PF Label `color` / `variant` / `icon` / text. */
function getStatusProps(
  status: LwStatusValue,
): Pick<LabelProps, 'color' | 'variant' | 'icon' | 'children'> {
  const { icon: Icon, label, color, variant } = getLwStatus(status);
  return {
    ...(color ? { color } : {}),
    ...(variant ? { variant } : {}),
    ...(label ? { children: label } : {}),
    ...(Icon ? { icon: <Icon /> } : {}),
  };
}

type LwLabelOwnedProps = {
  /**
   * Lightwell status, as the data names it (`'Critical'`, `'partial'`) — maps to PF
   * `color` / `variant` / `icon` and the default text. Call-site props / children still win.
   */
  status?: LwStatusValue;
  /**
   * Popover content (header / body / footer, plus PF Popover options). When set, the label
   * becomes a keyboard-focusable button that toggles an `LwPopover`.
   */
  popover?: Omit<LwPopoverProps, 'hasTrigger'>;
};

/**
 * Lightwell-owned props + PF `Label` passthrough. PF's own `status` (success / warning / …) is
 * replaced by the shared Lightwell status map (`status` in `components.config.ts`).
 */
export type LwLabelProps = LwLabelOwnedProps & Omit<LabelProps, 'status'>;

// PF renders an interactive (button) label only when it has a click handler; LwPopover owns
// open/close, so the handler itself has nothing to do.
const noop = () => undefined;

/**
 * Kit **primitive** — configured PF [`Label`](https://www.patternfly.org/components/label).
 * Logic harness: root = `Label`; `lw-c-label` merges onto that node (no wrapper).
 * `status` maps a Lightwell status to its presentation; `popover` makes the label a popover trigger.
 * Other PF props (`isCompact`, …) pass through and win over the status map.
 * Defaults live in `components.config.ts` → `componentsConfig.label`.
 */
export function LwLabel({ status, popover, className, ...rest }: LwLabelProps) {
  const labelProps = mergeComponentProps(
    { ...getLwLabelDefaults(), ...(status ? getStatusProps(status) : {}) },
    {
      ...rest,
      className: mergeClassNames('lw-c-label', className),
    },
  );

  if (!popover) {
    return <Label {...labelProps} />;
  }

  return (
    <LwPopover
      {...popover}
      hasTrigger={<Label {...labelProps} onClick={labelProps.onClick ?? noop} />}
    />
  );
}

export default LwLabel;
