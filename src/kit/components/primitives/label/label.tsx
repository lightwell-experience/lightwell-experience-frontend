import { Label, type LabelProps } from '@patternfly/react-core';
import { CopyIcon } from '@patternfly/react-icons/dist/esm/icons/copy-icon';
import { useEffect, useState, type CSSProperties } from 'react';

import {
  getLwLabelDefaults,
  getLwStatus,
  mergeClassNames,
  mergeComponentProps,
  type LwStatusValue,
} from 'kit/components/components.config';
import { LwPopover, type LwPopoverProps } from '../popover/popover';
import { LwTooltip } from '../tooltip/tooltip';
import './label.css';

/** Shared status (`status` in `components.config.ts`) → PF Label `color` / `variant` / `icon` / text. */
function getStatusProps(
  status: LwStatusValue,
): Pick<LabelProps, 'color' | 'variant' | 'icon' | 'children' | 'style'> {
  const { icon: Icon, label, color, variant, paint } = getLwStatus(status);
  const style = {
    ...(paint?.background ? { '--pf-v6-c-label--BackgroundColor': paint.background } : {}),
    ...(paint?.text ? { '--pf-v6-c-label--Color': paint.text } : {}),
  } as CSSProperties;
  return {
    ...(color ? { color } : {}),
    ...(variant ? { variant } : {}),
    ...(label ? { children: label } : {}),
    ...(Icon ? { icon: <Icon /> } : {}),
    ...(Object.keys(style).length ? { style } : {}),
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
   * Text a click copies to the clipboard. The label becomes a clickable copy label
   * (copy icon, "Copy" / "Copied" tooltip). Not combined with `popover`.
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
 * `copy` label: click copies, and the `LwTooltip` (mounted on first hover / focus, so a
 * table can hold one per row) reads "Copied" for two seconds after the write succeeds.
 */
function CopyLabel({ copy, ...labelProps }: LabelProps & { copy: string }) {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  return (
    <LwTooltip content={isCopied ? 'Copied' : 'Copy'} aria-live='polite'>
      <Label
        icon={<CopyIcon />}
        {...labelProps}
        onClick={() => {
          navigator.clipboard?.writeText(copy).then(
            () => setIsCopied(true),
            () => undefined,
          );
        }}
      />
    </LwTooltip>
  );
}

export default LwLabel;
