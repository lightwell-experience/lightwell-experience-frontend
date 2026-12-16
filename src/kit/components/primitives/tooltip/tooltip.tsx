import { Tooltip, type TooltipProps } from '@patternfly/react-core';
import HelpIcon from '@patternfly/react-icons/dist/esm/icons/help-icon';
import {
  cloneElement,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  getLwTooltipDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
import { LwButton, type LwButtonProps } from '../button/button';
import './tooltip.css';

type LwTooltipOwnedProps = {
  /**
   * Trigger element — maps to PF Tooltip `children`.
   * When omitted, kit composes `LwButton` with `isCircle` + `variant="plain"`.
   */
  children?: ReactElement;
  /** Tooltip body — PF `content`. */
  content: ReactNode;
  /**
   * Applied to the default circle `LwButton` when `children` is omitted.
   * `isCircle` / `variant` stay kit-owned on that default (circle + plain).
   */
  triggerProps?: Omit<LwButtonProps, 'isCircle' | 'variant'>;
};

/** Owned slots + PF `Tooltip` passthrough. `children` / `content` owned above. */
export type LwTooltipProps = LwTooltipOwnedProps & Omit<TooltipProps, 'children' | 'content'>;

type TriggerHandlers = {
  ref?: unknown;
  onMouseEnter?: (event: MouseEvent) => void;
  onFocus?: (event: FocusEvent) => void;
};

/**
 * Kit **primitive** — configured PF `Tooltip`.
 * Logic harness: root = `Tooltip`. Default trigger = circle plain `LwButton` + HelpIcon.
 * Call sites vary `content` / labels / icon; they do not reinvent the circle-help control.
 * Defaults live in `components.config.ts` → `componentsConfig.tooltip`.
 *
 * **Deferred mount.** A PF `Tooltip` mounts a `Popper` that reads the trigger's
 * computed style on every render and wraps the trigger in a `display: contents`
 * node, whether or not the tooltip ever shows. A table with a tooltip per row
 * pays that per row. So the PF `Tooltip` mounts on the trigger's first hover or
 * focus, attached by `triggerRef` (no wrapper node, the trigger never remounts,
 * focus stays put); PF then owns show / hide / Escape and `aria-describedby`
 * exactly as before. Triggers that cannot take a ref (a component element), or
 * a caller controlling visibility (`isVisible`, `trigger="manual"`, `triggerRef`),
 * get the PF `Tooltip` immediately.
 */
export function LwTooltip({ children, content, triggerProps, className, ...rest }: LwTooltipProps) {
  const tooltipProps = mergeComponentProps(getLwTooltipDefaults(), {
    ...rest,
    className: mergeClassNames('lw-c-tooltip', className),
  });
  const triggerRef = useRef<HTMLElement>(null);
  const [isArmed, setIsArmed] = useState(false);

  const childProps = (children?.props ?? {}) as TriggerHandlers;
  const childRef = (children as { ref?: unknown } | undefined)?.ref;
  const canDefer =
    rest.isVisible === undefined &&
    rest.trigger !== 'manual' &&
    rest.triggerRef === undefined &&
    (children == null || (typeof children.type === 'string' && childRef == null));

  const { children: triggerChildren, ...buttonTriggerProps } = triggerProps ?? {};

  if (!canDefer) {
    const trigger = children ?? (
      <LwButton isCircle variant='plain' aria-label='More information' {...buttonTriggerProps}>
        {triggerChildren ?? <HelpIcon />}
      </LwButton>
    );
    return (
      <Tooltip {...tooltipProps} content={content}>
        {trigger}
      </Tooltip>
    );
  }

  const arm = () => setIsArmed(true);
  const trigger = children ? (
    cloneElement(children as ReactElement<TriggerHandlers>, {
      ref: triggerRef,
      onMouseEnter: (event: MouseEvent) => {
        childProps.onMouseEnter?.(event);
        arm();
      },
      onFocus: (event: FocusEvent) => {
        childProps.onFocus?.(event);
        arm();
      },
    })
  ) : (
    <LwButton
      isCircle
      variant='plain'
      aria-label='More information'
      {...buttonTriggerProps}
      innerRef={triggerRef}
      onMouseEnter={(event) => {
        buttonTriggerProps.onMouseEnter?.(event);
        arm();
      }}
      onFocus={(event) => {
        buttonTriggerProps.onFocus?.(event);
        arm();
      }}
    >
      {triggerChildren ?? <HelpIcon />}
    </LwButton>
  );

  return (
    <>
      {trigger}
      {isArmed ? (
        // Mounted mid-hover / mid-focus: `isVisible` shows it now (after PF's entry
        // delay); PF's own trigger listeners take over from here.
        <Tooltip
          aria-live='off'
          {...tooltipProps}
          content={content}
          triggerRef={triggerRef}
          isVisible
        />
      ) : null}
    </>
  );
}

export default LwTooltip;
