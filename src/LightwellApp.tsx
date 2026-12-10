import '@patternfly/react-catalog-view-extension/dist/css/react-catalog-view-extension.css';
import './kit/lightwell.config.css';
import './kit/components/components.config.css';
import './kit/components/assemblies/page/page.config.css';
import './kit/patternfly-base-overrides.css';
import '../styles/lightwell-chrome-overrides.scss';
import '../styles/lightwell-clipboard-copy.scss';
import '../styles/lightwell-coverage-charts.scss';
import { Button } from '@patternfly/react-core';
import CogIcon from '@patternfly/react-icons/dist/esm/icons/cog-icon';
import { useChrome } from '@redhat-cloud-services/frontend-components/useChrome';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Route, Routes } from 'react-router-dom';
import Loader from 'components/Loader';

import { ErrorPage } from 'components/Error/ErrorPage';
import usePageSafe from 'Hooks/usePageSafe';
import SettingsDrawer from 'Pages/Lightwell/Settings/SettingsDrawer';
import {
  SettingsDrawerProvider,
  useSettingsDrawer,
} from 'Pages/Lightwell/Settings/SettingsDrawerContext';
import PackagesTable from 'Pages/Lightwell/Packages/PackagesTable';
import PackageDetails from 'Pages/Lightwell/Packages/PackageDetails';
import RepositoriesTable from 'Pages/Lightwell/Repositories/RepositoriesTable';
import Beacon from 'Pages/Lightwell/Beacon/Beacon';
import LightwellNotFound from 'Pages/Lightwell/components/LightwellNotFound';
import { LightwellDemoLayout } from 'Pages/Lightwell/LightwellDemoContext';
import LightwellLayout from 'Pages/Lightwell/LightwellLayout';
import { lightwellConfig } from 'kit/lightwell.config';
import { isFeatureOn } from 'services/Features/FeatureApi';
import { useAppContext } from './middleware/AppContext';
import CoverageReport from 'Pages/Lightwell/Lens/CoverageReport';
import ManifestUpload from 'Pages/Lightwell/Lens/ManifestUpload';
import TermsGuard from 'Pages/Lightwell/components/TermsGuard';
import Submissions from 'Pages/Lightwell/Submissions/Submissions';
import { LwErrorState } from 'kit/components/primitives';
import { LwPageHeader } from 'kit/components/assemblies';

// Separated so it can consume SettingsDrawerContext after the provider mounts.
function LightwellAppInner() {
  const pageSafe = usePageSafe();
  const { hideGlobalFilter } = useChrome();
  const { features, isFetchingPermissions, permissionsError, rbac } = useAppContext();
  const { openDrawer } = useSettingsDrawer();

  // Interim hack: inject settings gear into Chrome's masthead toolbar while
  // we wait for the HCC masthead update (agreed with Simon 2026-11-24).
  // Tries several known Chrome masthead selectors; falls back to a fixed-position
  // button when none match so the drawer can always be reached.
  const [toolbarEl, setToolbarEl] = useState<Element | null>(null);
  const toolbarObserverRef = useRef<MutationObserver | null>(null);

  useEffect(() => {
    // Find Chrome's existing settings gear and inject our button into the same
    // parent so it lands right next to it. Excludes our own button and anything
    // inside a dialog to avoid false matches.
    const findToolbar = () => {
      const chromeGear = Array.from(document.querySelectorAll<HTMLElement>('button'))
        .find(
          (btn) =>
            btn.getAttribute('aria-label')?.toLowerCase().includes('settings') &&
            !btn.getAttribute('aria-label')?.includes('Lightwell') &&
            !btn.closest('[role="dialog"]'),
        );

      if (chromeGear?.parentElement) {
        setToolbarEl(chromeGear.parentElement);
        toolbarObserverRef.current?.disconnect();
        return;
      }

      // Fallback: known Chrome masthead selectors
      const MASTHEAD_SELECTORS = [
        '.chr-c-hcc-toolbar',
        '.chr-c-masthead__content',
        '.pf-v6-c-masthead__content',
      ];
      for (const sel of MASTHEAD_SELECTORS) {
        const el = document.querySelector(sel);
        if (el) {
          setToolbarEl(el);
          toolbarObserverRef.current?.disconnect();
          return;
        }
      }
    };
    findToolbar();
    toolbarObserverRef.current = new MutationObserver(findToolbar);
    toolbarObserverRef.current.observe(document.body, { childList: true, subtree: true });
    return () => toolbarObserverRef.current?.disconnect();
  }, []);

  useEffect(() => {
    hideGlobalFilter(true);
  }, [hideGlobalFilter]);

  // Kit CSS is webpack-scoped to `html.${htmlThemeClass}`. Chrome may also set this
  // for /lightwell*; ensure it while Lightwell is mounted so LwPageHeader / kit units paint.
  useEffect(() => {
    const { classList } = document.documentElement;
    const themeClass = lightwellConfig.htmlThemeClass;
    classList.add(themeClass);
    return () => {
      classList.remove(themeClass);
    };
  }, []);

  // PF Page `isPlain` → `pf-m-plain`. Stage chrome may set this via Page props; local
  // insights-chrome-dev images and pre-promote prod often do not. Ensure the modifier
  // on Chrome's Lightwell page shell so overrides + PF plain tokens apply. Only remove
  // what we added. Watch the page node's class only — subtree on chrome root fights
  // React className reconciliation and can blink the shell.
  useEffect(() => {
    const { chromePageClass, pagePlainClass } = lightwellConfig;
    const ensured = new WeakSet<Element>();
    let applying = false;
    let pageObserver: MutationObserver | null = null;
    let watchedPage: HTMLElement | null = null;

    const ensurePagePlain = (): HTMLElement | null => {
      const page = document.querySelector<HTMLElement>(`.pf-v6-c-page.${chromePageClass}`);
      if (!page) return null;
      if (!page.classList.contains(pagePlainClass)) {
        applying = true;
        page.classList.add(pagePlainClass);
        ensured.add(page);
        applying = false;
      }
      return page;
    };

    const watchPage = (page: HTMLElement) => {
      if (watchedPage === page) return;
      pageObserver?.disconnect();
      watchedPage = page;
      pageObserver = new MutationObserver(() => {
        if (applying) return;
        ensurePagePlain();
      });
      pageObserver.observe(page, {
        attributes: true,
        attributeFilter: ['class'],
      });
    };

    const page = ensurePagePlain();
    if (page) {
      watchPage(page);
    }

    const mountRoot =
      document.querySelector('#chrome-app-render-root') ??
      document.querySelector('.pf-v6-c-page')?.parentElement ??
      document.body;
    const mountObserver = new MutationObserver(() => {
      const mounted = ensurePagePlain();
      if (mounted) {
        watchPage(mounted);
        mountObserver.disconnect();
      }
    });
    if (!page) {
      mountObserver.observe(mountRoot, { childList: true, subtree: true });
    }

    return () => {
      pageObserver?.disconnect();
      mountObserver.disconnect();
      if (watchedPage && ensured.has(watchedPage)) {
        watchedPage.classList.remove(pagePlainClass);
      }
    };
  }, []);

  // OUIA readiness on <html> — avoid an empty flex sibling under page__main.
  useEffect(() => {
    const { dataset } = document.documentElement;
    dataset.ouiaSafe = String(pageSafe);
    return () => {
      delete dataset.ouiaSafe;
    };
  }, [pageSafe]);

  const termsEnabled =
    !!features?.lightwellterms?.enabled && !!features?.lightwellterms?.accessible;

  const routes = (
    <Routes>
      {/* Demo routes keep their own layout — no live subnav */}
      <Route path='demo' element={<LightwellDemoLayout />}>
        <Route index element={<RepositoriesTable />} />
        <Route path=':repoName/:group/:packageName' element={<PackageDetails />} />
        <Route path=':repoName/:packageName' element={<PackageDetails />} />
        <Route path=':repoName' element={<PackagesTable />} />
      </Route>
      {/* Live routes share LightwellLayout which renders the subnav inside pf-v6-c-page__main */}
      <Route element={<LightwellLayout />}>
        <Route index element={<RepositoriesTable />} />
        {features?.lightwellbeacon?.enabled && features?.lightwellbeacon?.accessible ? (
          <Route path='beacon' element={<Beacon />} />
        ) : null}
        {isFeatureOn(features?.lightwellclearinghouse) ||
        isFeatureOn(features?.lightwellclearinghouseread) ? (
          <Route path='submissions' element={<Submissions />} />
        ) : null}
        {features?.lightwelllens?.enabled && features?.lightwelllens?.accessible ? (
          <>
            <Route path='lens' element={<ManifestUpload />} />
            <Route path='lens/:reportUUID' element={<CoverageReport />} />
          </>
        ) : null}
        <Route path=':repoName/:group/:packageName' element={<PackageDetails />} />
        <Route path=':repoName/:packageName' element={<PackageDetails />} />
        <Route path=':repoName' element={<PackagesTable />} />
        <Route path='*' element={<LightwellNotFound />} />
      </Route>
    </Routes>
  );

  return (
    <>
      <SettingsDrawer>
        <ErrorPage>
          {permissionsError ? (
            <LwPageHeader hero>
              <LwErrorState
                titleText='Unable to load permissions'
                bodyText='We could not verify your access. Check your connection and try again.'
                customFooter={
                  <Button variant='primary' onClick={() => window.location.reload()}>
                    Retry
                  </Button>
                }
              />
            </LwPageHeader>
          ) : isFetchingPermissions ? (
            <Loader />
          ) : rbac && !rbac.repoRead ? (
            <LwPageHeader hero>
              <LwErrorState
                titleText='You do not have permission to access Lightwell'
                bodyText='Contact your Organization Administrator to request access.'
              />
            </LwPageHeader>
          ) : termsEnabled ? (
            <TermsGuard>{routes}</TermsGuard>
          ) : (
            routes
          )}
        </ErrorPage>
      </SettingsDrawer>
      {toolbarEl ? (
        createPortal(
          <button
            className='chr-c-hcc-toolbar__btn'
            type='button'
            aria-label='Lightwell settings'
            onClick={() => openDrawer('appearance')}
          >
            <CogIcon aria-hidden />
          </button>,
          toolbarEl,
        )
      ) : (
        // Fallback: fixed-position gear button when no Chrome masthead selector matches.
        // Remove once the HCC masthead update lands and we can portal properly.
        <button
          type='button'
          aria-label='Lightwell settings'
          onClick={() => openDrawer('appearance')}
          style={{
            position: 'fixed',
            top: '12px',
            right: '16px',
            zIndex: 500,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--pf-t--global--text--color--regular)',
            padding: '6px',
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <CogIcon aria-hidden style={{ width: '1.25em', height: '1.25em' }} />
        </button>
      )}
    </>
  );
}

export default function LightwellApp() {
  return (
    <SettingsDrawerProvider>
      <LightwellAppInner />
    </SettingsDrawerProvider>
  );
}
