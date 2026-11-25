import {
  Backdrop,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelContent,
  Tab,
  Tabs,
  TabTitleText,
  Title,
} from '@patternfly/react-core';
import drawerStyles from '@patternfly/react-styles/css/components/Drawer/drawer';
import type { PropsWithChildren } from 'react';
import { createPortal } from 'react-dom';
import { createUseStyles } from 'react-jss';

import { useDrawerOverlay } from '../hooks/useDrawerOverlay';
import { type SettingsSection, useSettingsDrawer } from './SettingsDrawerContext';
import AccessManagementSection from './components/AccessManagementSection';
import NotificationsSection from './components/NotificationsSection';

const SETTINGS_DRAWER_TITLE_ID = 'lightwell-settings-drawer-title';

const useStyles = createUseStyles({
  // Overlay wrapper: fills the viewport, panel captures pointer events.
  overlayDrawer: {
    position: 'fixed',
    inset: 0,
    height: '100%',
    pointerEvents: 'none',
    '& .pf-v6-c-drawer__panel': {
      pointerEvents: 'auto',
    },
  },
  body: {
    padding: 'var(--pf-t--global--spacer--lg, 1.5rem)',
    overflowY: 'auto' as const,
  },
});

type SettingsDrawerProps = PropsWithChildren;

/**
 * Global settings slide-out panel: Access Management + Notifications.
 *
 * Mirrors the SubmissionDrawer pattern exactly: <Drawer> stays in the React
 * component tree so DrawerPanelContent receives its context. When open, the
 * panel is portaled to document.body as a full-viewport overlay. The page
 * layout is never split — the in-tree Drawer only provides the PF context.
 */
const SettingsDrawer = ({ children }: SettingsDrawerProps) => {
  const classes = useStyles();
  const { isOpen, activeSection, closeDrawer, setActiveSection } = useSettingsDrawer();

  const { isOverlayMounted, isOverlayExpanded, onOverlayTransitionEnd, onEscape } =
    useDrawerOverlay({ isExpanded: isOpen, onClose: closeDrawer });

  const panelContent = (
    <DrawerPanelContent
      isResizable
      isGlass
      id='lightwell-settings-panel'
      minSize='340px'
      maxSize='600px'
      widths={{ default: 'width_33' }}
      resizeAriaLabel='Resize settings panel'
      focusTrap={{
        enabled: true,
        elementToFocusOnExpand: `#${SETTINGS_DRAWER_TITLE_ID}`,
        'aria-labelledby': SETTINGS_DRAWER_TITLE_ID,
      }}
    >
      <DrawerHead>
        <Title id={SETTINGS_DRAWER_TITLE_ID} tabIndex={-1} headingLevel='h2' size='lg'>
          Settings
        </Title>
        <DrawerActions>
          <DrawerCloseButton onClose={closeDrawer} />
        </DrawerActions>
      </DrawerHead>

      <Tabs
        activeKey={activeSection}
        onSelect={(_e, key) => setActiveSection(key as SettingsSection)}
        aria-label='Settings sections'
      >
        <Tab eventKey='access' title={<TabTitleText>Access</TabTitleText>}>
          <div className={classes.body}>
            <AccessManagementSection />
          </div>
        </Tab>
        <Tab eventKey='notifications' title={<TabTitleText>Notifications</TabTitleText>}>
          <div className={classes.body}>
            <NotificationsSection isDrawerOpen={isOpen} />
          </div>
        </Tab>
      </Tabs>
    </DrawerPanelContent>
  );

  return (
    <Drawer isExpanded={isOpen} onKeyDown={onEscape} isPill position='end'>
      <DrawerContent
        panelContent={
          isOverlayMounted
            ? createPortal(
                <Backdrop onClick={closeDrawer}>
                  <div
                    className={`${drawerStyles.drawer} ${isOverlayExpanded ? drawerStyles.modifiers.expanded : ''} ${drawerStyles.modifiers.pill} ${classes.overlayDrawer}`}
                    onClick={(event) => event.stopPropagation()}
                    onTransitionEnd={onOverlayTransitionEnd}
                  >
                    <div className={drawerStyles.drawerMain}>
                      <div className={drawerStyles.drawerContent} />
                      {panelContent}
                    </div>
                  </div>
                </Backdrop>,
                document.body,
              )
            : panelContent
        }
      >
        <DrawerContentBody>{children}</DrawerContentBody>
      </DrawerContent>
    </Drawer>
  );
};

export default SettingsDrawer;
