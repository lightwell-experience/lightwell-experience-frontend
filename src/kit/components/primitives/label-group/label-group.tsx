import { Children, type ReactNode } from 'react';
import { LabelGroup, type LabelGroupProps } from '@patternfly/react-core';

import {
  getLwLabelGroupDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
// Sibling by path, not the primitives barrel — this unit lives inside that barrel.
import { LwLabel } from '../label/label';

type LwLabelGroupOwnedProps = {
  /** Call site owns the labels: pass N `LwLabel`. */
  children?: ReactNode;
  /** Labels shown before overflow. Inline → PF `numLabels`; popover → slice point. */
  numLabels?: number;
  /**
   * How overflow is revealed:
   * - `'inline'` (default) — PF `LabelGroup` as is: "N more" expands the rest in place.
   * - `'popover'` — "+N more" (PF overflow label) opens the rest in a popover, so the row
   *   never grows. For tight cells and chrome.
   */
  overflowVariant?: 'inline' | 'popover';
};

/** PF `LabelGroup` passthrough. `ref` is omitted: PF `LabelGroup` is a class component, so
 * its `HTMLUListElement` ref type conflicts with the class-instance ref JSX expects. */
export type LwLabelGroupProps = LwLabelGroupOwnedProps &
  Omit<LabelGroupProps, 'children' | 'numLabels' | 'ref'>;

/**
 * Kit **primitive** — configured PF [`LabelGroup`](https://www.patternfly.org/components/label#label-group).
 * One host in both overflow modes; `lw-c-label-group` merges onto it.
 *
 * `overflowVariant="popover"` fills the one gap PF leaves: the visible labels render in the
 * group and the rest sit behind an overflow `LwLabel` (PF `variant="overflow"`) in
 * `addLabelControl`, which opens them in an `LwPopover`. PF paints the overflow label; no
 * unit CSS. Defaults live in `components.config.ts` → `componentsConfig.labelGroup`.
 */
export function LwLabelGroup({
  children,
  numLabels,
  overflowVariant = 'inline',
  className,
  ...rest
}: LwLabelGroupProps) {
  const groupProps = mergeComponentProps(getLwLabelGroupDefaults(), {
    ...rest,
    className: mergeClassNames('lw-c-label-group', className),
  });

  if (overflowVariant === 'inline') {
    return (
      <LabelGroup numLabels={numLabels} {...groupProps}>
        {children}
      </LabelGroup>
    );
  }

  const labels = Children.toArray(children);
  const shown = numLabels ?? labels.length;
  const overflow = labels.slice(shown);

  return (
    <LabelGroup
      {...groupProps}
      numLabels={shown}
      addLabelControl={
        overflow.length > 0 ? (
          <LwLabel
            variant='overflow'
            isCompact={groupProps.isCompact}
            aria-label={`Show ${overflow.length} more`}
            popover={{
              hasBody: (
                <LabelGroup isCompact={groupProps.isCompact} numLabels={overflow.length}>
                  {overflow}
                </LabelGroup>
              ),
            }}
          >
            +{overflow.length} more
          </LwLabel>
        ) : undefined
      }
    >
      {labels.slice(0, shown)}
    </LabelGroup>
  );
}

export default LwLabelGroup;
