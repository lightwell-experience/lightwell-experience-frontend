import { Backdrop } from '@patternfly/react-core';
import { type PropsWithChildren } from 'react';
import { createPortal } from 'react-dom';

import { LwDrawer } from 'kit/components/primitives';
import type { CoverageReportPackage } from 'services/Lightwell/CoverageReportsApi';
import { useDrawerOverlay } from '../../hooks/useDrawerOverlay';
import PartialMatchDetailsPanel, {
  PARTIAL_MATCH_DRAWER_TITLE_ID,
  PartialMatchDrawerHead,
} from './PartialMatchDetailsPanel';
import '../../../../../styles/lightwell-lens.scss';

type PartialMatchDrawerProps = PropsWithChildren<{
  // The partial package whose details to show, or null when the drawer is closed.
  selected: CoverageReportPackage | null;
  onClose: () => void;
}>;

/**
 * Overlay drawer for a package's partial-match details. Same shell as the
 * Beacon trends drawer: `LwDrawer` portaled to the body, with a backdrop
 * behind it, so the panel clears the console masthead.
 */
const PartialMatchDrawer = ({ selected, onClose, children }: PartialMatchDrawerProps) => {
  const isExpanded = selected != null;

  const { isOverlayMounted, isOverlayExpanded, onOverlayTransitionEnd } = useDrawerOverlay({
    isExpanded,
    onClose,
  });

  return (
    <>
      {children}
      {isOverlayMounted && createPortal(<Backdrop onClick={onClose} />, document.body)}
      {isOverlayMounted && selected ? (
        <LwDrawer
          isViewport
          position='end'
          isExpanded={isOverlayExpanded}
          onTransitionEnd={onOverlayTransitionEnd}
          onPanelClose={onClose}
          panelCloseAriaLabel='Close match details'
          panelHead={<PartialMatchDrawerHead pkg={selected} />}
          panelContent={<PartialMatchDetailsPanel pkg={selected} />}
          panelProps={{
            id: 'lightwell-partial-match-details-panel',
            minSize: '380px',
            defaultSize: '480px',
            widths: { default: 'width_33' },
            resizeAriaLabel: 'Resize partial match details drawer',
            focusTrap: {
              enabled: true,
              elementToFocusOnExpand: `#${PARTIAL_MATCH_DRAWER_TITLE_ID}`,
              'aria-labelledby': PARTIAL_MATCH_DRAWER_TITLE_ID,
            },
          }}
        />
      ) : null}
    </>
  );
};

export default PartialMatchDrawer;
