import {
  useEffect,
  useLayoutEffect,
  useState,
  type KeyboardEvent,
  type TransitionEvent,
} from 'react';
import backdropStyles from '@patternfly/react-styles/css/components/Backdrop/backdrop';
import popoverStyles from '@patternfly/react-styles/css/components/Popover/popover';

const DRAWER_SLIDE_FALLBACK_MS = 400;

const POPOVER_SELECTOR = `.${popoverStyles.popover}`;

/**
 * An open PF popover closes itself on Escape (its own `document` keydown listener), so that
 * Escape must dismiss the popover only, not the drawer the popover sits in. The target check
 * covers focus inside the popover; the document check covers it staying on the trigger.
 */
const isEscapeForPopover = (target: EventTarget | null) =>
  (target instanceof Element && target.closest(POPOVER_SELECTOR) !== null) ||
  document.querySelector(POPOVER_SELECTOR) !== null;

type UseDrawerOverlayProps = {
  isExpanded: boolean;
  onClose: () => void;
};

type UseDrawerOverlayResult = {
  isOverlayMounted: boolean;
  isOverlayExpanded: boolean;
  onOverlayTransitionEnd: (event: TransitionEvent<HTMLElement>) => void;
  onEscape: (event: KeyboardEvent<HTMLElement>) => void;
};

export const useDrawerOverlay = ({
  isExpanded,
  onClose,
}: UseDrawerOverlayProps): UseDrawerOverlayResult => {
  const [isOverlayMounted, setIsOverlayMounted] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const isOverlayExpanded = isExpanded && hasEntered;

  useLayoutEffect(() => {
    if (isExpanded) {
      setIsOverlayMounted(true);
      return undefined;
    }

    setHasEntered(false);
    return undefined;
  }, [isExpanded]);

  useLayoutEffect(() => {
    if (!isExpanded || !isOverlayMounted) {
      return undefined;
    }

    const frame = requestAnimationFrame(() => setHasEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [isExpanded, isOverlayMounted]);

  useLayoutEffect(() => {
    if (!isOverlayMounted) {
      return undefined;
    }

    const onDocumentEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !isEscapeForPopover(event.target)) {
        onClose();
      }
    };

    // Capture phase: this runs before a popover opened later (its listener is added after
    // this one) has dismissed itself, so a popover that is open is still in the document.
    document.body.classList.add(backdropStyles.backdropOpen);
    document.addEventListener('keydown', onDocumentEscape, true);

    return () => {
      document.body.classList.remove(backdropStyles.backdropOpen);
      document.removeEventListener('keydown', onDocumentEscape, true);
    };
  }, [isOverlayMounted, onClose]);

  useEffect(() => {
    if (isExpanded || !isOverlayMounted) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setIsOverlayMounted(false), DRAWER_SLIDE_FALLBACK_MS);
    return () => window.clearTimeout(timeoutId);
  }, [isExpanded, isOverlayMounted]);

  const onEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && !isEscapeForPopover(event.target)) {
      onClose();
    }
  };

  const onOverlayTransitionEnd = (event: TransitionEvent<HTMLElement>) => {
    if (event.propertyName !== 'transform' || isExpanded) {
      return;
    }

    setIsOverlayMounted(false);
  };

  return {
    isOverlayMounted,
    isOverlayExpanded,
    onOverlayTransitionEnd,
    onEscape,
  };
};
