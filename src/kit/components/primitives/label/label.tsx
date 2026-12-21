import { Label, Tooltip, type LabelProps } from '@patternfly/react-core';
import { CopyIcon } from '@patternfly/react-icons/dist/esm/icons/copy-icon';
import { useEffect, useId, useState } from 'react';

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
  /**
   * Text a click copies to the clipboard. The label becomes a compact clickable copy
   * label (copy icon, "Copy" / "Copied" tooltip). Not combined with `popover`.
   */
  copy?: string;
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
export function LwLabel({ status, popover, copy, className, ...rest }: LwLabelProps) {
  const labelProps = mergeComponentProps(
    { ...getLwLabelDefaults(), ...(status ? getStatusProps(status) : {}) },
    {
      ...rest,
      className: mergeClassNames('lw-c-label', className),
    },
  );

  if (copy != null) {
    return <CopyLabel {...labelProps} copy={copy} />;
  }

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

const COPIED_MS = 2000;

/**
 * `copy` label. The tooltip mounts on the label's first hover / focus (like `LwTooltip`'s
 * deferral: a table can hold one per row), found by the label's `id`; after that PF owns
 * show / hide, and the text turns to "Copied" for two seconds after a click.
 */
function CopyLabel({ copy, ...labelProps }: LabelProps & { copy: string }) {
  const generatedId = useId();
  const id = labelProps.id ?? `lw-copy-label-${generatedId.replace(/:/g, '')}`;
  const [isArmed, setIsArmed] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const arm = () => setIsArmed(true);
  return (
    <>
      <Label
        isCompact
        icon={<CopyIcon />}
        {...labelProps}
        id={id}
        onMouseEnter={arm}
        onFocus={arm}
        onClick={() => {
          void navigator.clipboard?.writeText(copy);
          setIsCopied(true);
        }}
      />
      {isArmed ? (
        <Tooltip
          aria-live='polite'
          content={isCopied ? 'Copied' : 'Copy'}
          triggerRef={() => document.getElementById(id) as HTMLElement}
          isVisible
        />
      ) : null}
    </>
  );
}

export default LwLabel;
