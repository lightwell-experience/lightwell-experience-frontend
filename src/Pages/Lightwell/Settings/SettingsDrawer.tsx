import {
  Backdrop,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelContent,
  Title,
} from '@patternfly/react-core';
import ExternalLinkAltIcon from '@patternfly/react-icons/dist/esm/icons/external-link-alt-icon';
import drawerStyles from '@patternfly/react-styles/css/components/Drawer/drawer';
import type { PropsWithChildren } from 'react';
import { createPortal } from 'react-dom';
import { useEffect, useRef } from 'react';
import { createUseStyles } from 'react-jss';

import { useDrawerOverlay } from '../hooks/useDrawerOverlay';
import { type SettingsSection, useSettingsDrawer } from './SettingsDrawerContext';
import AppearanceSection from './components/AppearanceSection';
import NotificationsSection from './components/NotificationsSection';
import ServiceAccountsSection from './components/ServiceAccountsSection';
import UsersGroupsSection from './components/UsersGroupsSection';

const SETTINGS_DRAWER_TITLE_ID = 'lightwell-settings-drawer-title';

const useStyles = createUseStyles({
  overlayDrawer: {
    position: 'fixed',
    inset: 0,
    height: '100%',
    pointerEvents: 'none',
    '& .pf-v6-c-drawer__panel': {
      pointerEvents: 'auto',
    },
  },
  columns: {
    display: 'flex',
    flexDirection: 'row' as const,
    flex: '1 1 0',
    minHeight: 0,
    overflow: 'hidden',
  },
  nav: {
    width: '20rem',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--lg)',
    paddingBlock: 'var(--pf-t--global--spacer--md)',
    paddingInline: 'var(--pf-t--global--spacer--md)',
    borderInlineEnd: '1px solid var(--pf-t--global--border--color--default)',
    overflowY: 'auto' as const,
  },
  section: {},
  sectionTitle: {
    margin: '0 0 var(--pf-t--global--spacer--sm)',
    paddingInline: 'var(--pf-t--global--spacer--sm)',
    fontSize: 'var(--pf-t--global--font--size--body--default)',
    fontWeight: 'var(--pf-t--global--font--weight--body--bold)',
    color: 'var(--pf-t--global--text--color--regular)',
  },
  sectionList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  navItem: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingBlock: 'var(--pf-t--global--spacer--xs)',
    paddingInline: 'var(--pf-t--global--spacer--md)',
    border: 0,
    borderRadius: 'var(--pf-t--global--border--radius--action--plain--default)',
    background: 'transparent',
    color: 'var(--pf-t--global--text--color--regular)',
    fontSize: 'var(--pf-t--global--font--size--body--default)',
    lineHeight: 'inherit',
    textAlign: 'start' as const,
    cursor: 'pointer',
    textDecoration: 'none',
    '&:hover': {
      background: 'var(--pf-t--global--background--color--action--plain--hover)',
    },
    '&:focus-visible': {
      outline: '2px solid var(--pf-t--global--color--brand--default)',
      outlineOffset: '2px',
    },
    '&[aria-current="page"]': {
      background: 'var(--pf-t--global--background--color--action--plain--clicked)',
    },
    '&[aria-current="page"]::before': {
      content: '""',
      position: 'absolute',
      insetBlock: '0.25rem',
      insetInlineStart: '-0.625rem',
      width: '0.1875rem',
      borderRadius: '999px',
      background: 'var(--pf-t--global--color--brand--default)',
    },
  },
  externalIcon: {
    flexShrink: 0,
    color: 'var(--pf-t--global--text--color--subtle)',
    fontSize: '0.75rem',
  },
  content: {
    flex: '1 1 0',
    minWidth: 0,
    overflowY: 'auto' as const,
    padding: 'var(--pf-t--global--spacer--md)',
  },
});

type SettingsDrawerProps = PropsWithChildren;

const SettingsDrawer = ({ children }: SettingsDrawerProps) => {
  const classes = useStyles();
  const { isOpen, activeSection, closeDrawer, setActiveSection } = useSettingsDrawer();

  const { isOverlayMounted, isOverlayExpanded, onOverlayTransitionEnd, onEscape } =
    useDrawerOverlay({ isExpanded: isOpen, onClose: closeDrawer });

  // Prevent the backdrop click from closing the drawer when the user drags the
  // resize splitter past the backdrop boundary and releases the mouse there.
  // The browser fires click on the LCA of the mousedown + mouseup targets;
  // since the splitter is inside the backdrop, that LCA is the backdrop itself.
  // We flag the drag on mousedown and clear it in a rAF after mouseup — the
  // click event fires synchronously between mouseup and rAF, so the guard holds.
  const isResizing = useRef(false);
  useEffect(() => {
    if (!isOverlayMounted) return;
    const onMouseDown = (e: MouseEvent) => {
      if ((e.target as Element).closest('.pf-v6-c-drawer__splitter')) {
        isResizing.current = true;
      }
    };
    const onMouseUp = () => {
      requestAnimationFrame(() => { isResizing.current = false; });
    };
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('mouseup', onMouseUp, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('mouseup', onMouseUp, true);
    };
  }, [isOverlayMounted]);

  const select = (section: SettingsSection) => () => setActiveSection(section);

  const NavButton = ({
    section,
    children: label,
  }: {
    section: SettingsSection;
    children: string;
  }) => (
    <li>
      <button
        type='button'
        className={classes.navItem}
        aria-current={activeSection === section ? 'page' : undefined}
        onClick={select(section)}
      >
        {label}
      </button>
    </li>
  );

  const NavLink = ({ href, children: label }: { href: string; children: string }) => (
    <li>
      <a
        className={classes.navItem}
        href={href}
        target='_blank'
        rel='noopener noreferrer'
      >
        {label}
        <ExternalLinkAltIcon className={classes.externalIcon} aria-hidden />
      </a>
    </li>
  );

  const panelContent = (
    <DrawerPanelContent
      isResizable
      isGlass
      id='lightwell-settings-panel'
      minSize='680px'
      maxSize='min(76rem, 85vw)'
      widths={{ default: 'width_66' }}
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

      <div className={classes.columns}>
        <nav aria-label='Settings sections' className={classes.nav}>
          <section className={classes.section}>
            <h3 className={classes.sectionTitle}>User Settings</h3>
            <ul className={classes.sectionList}>
              <NavButton section='appearance'>Appearance</NavButton>
              <NavButton section='alert-manager'>Alert Manager</NavButton>
              <NavButton section='service-accounts'>Service Accounts &amp; Tokens</NavButton>
              <NavLink href='https://www.redhat.com/wapps/ugc/protected/personalInfo.html'>
                Edit profile
              </NavLink>
            </ul>
          </section>

          <section className={classes.section}>
            <h3 className={classes.sectionTitle}>Console Settings</h3>
            <ul className={classes.sectionList}>
              <NavLink href='https://console.redhat.com/settings/integrations?category=overview'>
                Integrations
              </NavLink>
              <NavLink href='https://console.redhat.com/settings/notifications'>
                Notifications
              </NavLink>
            </ul>
          </section>

          <section className={classes.section}>
            <h3 className={classes.sectionTitle}>Access Management</h3>
            <ul className={classes.sectionList}>
              <NavButton section='users-groups'>Users and Groups</NavButton>
              <NavLink href='https://console.redhat.com/iam/user-access/roles'>Roles</NavLink>
              <NavLink href='https://console.redhat.com/iam/user-access/workspaces'>Workspaces</NavLink>
            </ul>
          </section>

          <section className={classes.section}>
            <h3 className={classes.sectionTitle}>Organization Management</h3>
            <ul className={classes.sectionList}>
              <NavLink href='https://sso.redhat.com/auth/realms/redhat-external/account/#/security/authenticator'>
                Authentication
              </NavLink>
              <NavLink href='https://console.redhat.com/settings/idp'>
                Identity Provider Integration
              </NavLink>
            </ul>
          </section>
        </nav>

        <div className={classes.content}>
          {activeSection === 'appearance' && <AppearanceSection />}
          {activeSection === 'alert-manager' && <NotificationsSection isDrawerOpen={isOpen} />}
          {activeSection === 'service-accounts' && <ServiceAccountsSection />}
          {activeSection === 'users-groups' && <UsersGroupsSection />}
        </div>
      </div>
    </DrawerPanelContent>
  );

  return (
    <Drawer isExpanded={isOpen} onKeyDown={onEscape} isPill position='end'>
      <DrawerContent
        panelContent={
          isOverlayMounted
            ? createPortal(
                <Backdrop onClick={() => { if (!isResizing.current) closeDrawer(); }}>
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
