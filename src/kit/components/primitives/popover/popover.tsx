import { Popover, type PopoverProps } from '@patternfly/react-core';
import {
  cloneElement,
  isValidElement,
  useCallback,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  getLwPopoverDefaults,
  mergeClassNames,
  mergeComponentProps,
} from 'kit/components/components.config';
import './popover.css';

type LwPopoverOwnedProps = {
  /**
   * Trigger element — maps to PF Popover `children`.
   * Optional when using `triggerRef` for external trigger control.
   */
  hasTrigger?: ReactElement;
  /** Maps to PF `headerContent`. */
  hasHeader?: ReactNode;
  /** Maps to PF `bodyContent`. Required. */
  hasBody: ReactNode | ((hide: () => void) => ReactNode);
  /** Maps to PF `footerContent`. */
  hasFooter?: ReactNode | ((hide: () => void) => ReactNode);
};

/** Lightwell-owned props + PF `Popover` passthrough.
 * PF `children` / header / body / footer content props are owned by `has*`. */
export type LwPopoverProps = LwPopoverOwnedProps &
  Omit<PopoverProps, 'children' | 'headerContent' | 'bodyContent' | 'footerContent'>;

/**
 * Kit **primitive** — configured PF `Popover`.
 *
 * One base unit: host = `Popover`. Lightwell `has*` props map onto PF content slots;
 * they do not promote this to an assembly.
 * Defaults live in `components.config.ts` → `componentsConfig.popover`.
 *
 * **Deferred mount.** Like `LwTooltip`: a PF `Popover` mounts a `Popper` that reads
 * the trigger's computed style on every render and wraps the trigger in a
 * `display: contents` node, open or not. So the PF `Popover` mounts on the first
 * click of `hasTrigger`, attached to the clicked element by `triggerRef` (the
 * trigger never remounts). From then on PF owns the trigger, outside click, Escape,
 * close button and focus trap; this unit only keeps the open state. A caller that
 * controls the popover (`isVisible`, `shouldOpen` / `shouldClose`, `onShow` /
 * `onHide`, `triggerRef`) or uses hover gets the PF `Popover` immediately.
 */
export function LwPopover({
  hasTrigger,
  hasHeader,
  hasBody,
  hasFooter,
  className,
  ...rest
}: LwPopoverProps) {
  // `headerContent` / `bodyContent` / `footerContent` are excluded from
  // LwPopoverPassthroughProps (they are owned by `has*`). Merge only what the
  // config type allows, then spread the content slots directly onto the host.
  const popoverProps = mergeComponentProps(getLwPopoverDefaults(), {
    ...rest,
    className: mergeClassNames('lw-c-popover', className),
  });

  const triggerElementRef = useRef<HTMLElement | null>(null);
  const getTriggerElement = useCallback(() => triggerElementRef.current as HTMLElement, []);
  const [isArmed, setIsArmed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const canDefer =
    isValidElement(hasTrigger) &&
    popoverProps.isVisible == null &&
    popoverProps.triggerRef === undefined &&
    popoverProps.shouldOpen === undefined &&
    popoverProps.shouldClose === undefined &&
    popoverProps.onShow === undefined &&
    popoverProps.onHide === undefined &&
    (popoverProps.triggerAction ?? 'click') === 'click';

  if (!canDefer) {
    return (
      <Popover
        {...popoverProps}
        headerContent={hasHeader}
        bodyContent={hasBody}
        footerContent={hasFooter}
      >
        {hasTrigger}
      </Popover>
    );
  }

  const trigger = hasTrigger as ReactElement<{ onClick?: (event: MouseEvent) => void }>;
  return (
    <>
      {cloneElement(trigger, {
        onClick: (event: MouseEvent) => {
          trigger.props.onClick?.(event);
          if (isArmed) return; // PF listens on the element from here on.
          triggerElementRef.current = event.currentTarget as HTMLElement;
          setIsArmed(true);
          setIsOpen(true);
        },
      })}
      {isArmed ? (
        <Popover
          {...popoverProps}
          headerContent={hasHeader}
          bodyContent={hasBody}
          footerContent={hasFooter}
          triggerRef={getTriggerElement}
          isVisible={isOpen}
          shouldOpen={() => setIsOpen(true)}
          shouldClose={() => setIsOpen(false)}
        />
      ) : null}
    </>
  );
}

export default LwPopover;
