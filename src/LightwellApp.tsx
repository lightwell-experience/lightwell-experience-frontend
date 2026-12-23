import '@patternfly/react-catalog-view-extension/dist/css/react-catalog-view-extension.css';
import './kit/lightwell.config.css';
import './kit/components/components.config.css';
import './kit/components/assemblies/page/page.config.css';
import './kit/patternfly-base-overrides.css';
import '../styles/lightwell-chrome-overrides.scss';
import '../styles/lightwell-clipboard-copy.scss';
import '../styles/lightwell-coverage-charts.scss';
import { Button } from '@patternfly/react-core';
import { useChrome } from '@redhat-cloud-services/frontend-components/useChrome';
import { type ReactNode, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';

import { ErrorPage } from 'components/Error/ErrorPage';
import usePageSafe from 'Hooks/usePageSafe';
import PackagesTable from 'Pages/Lightwell/Packages/PackagesTable';
import PackageDetails from 'Pages/Lightwell/Packages/PackageDetails';
import RepositoriesTable from 'Pages/Lightwell/Repositories/RepositoriesTable';
import Beacon from 'Pages/Lightwell/Beacon/Beacon';
import LightwellNotFound from 'Pages/Lightwell/components/LightwellNotFound';
import StartupGate from 'Pages/Lightwell/components/StartupGate';
import { LightwellDemoLayout } from 'Pages/Lightwell/LightwellDemoContext';
import LightwellLayout from 'Pages/Lightwell/LightwellLayout';
import { lightwellConfig } from 'kit/lightwell.config';
import { isFeatureOn } from 'services/Features/FeatureApi';
import { useTermsRequired } from 'services/Lightwell/TermsQueries';
import { useAppContext } from './middleware/AppContext';
import CoverageReport from 'Pages/Lightwell/Lens/CoverageReport';
import ManifestUpload from 'Pages/Lightwell/Lens/ManifestUpload';
import TermsGuard from 'Pages/Lightwell/components/TermsGuard';
import Submissions from 'Pages/Lightwell/Submissions/Submissions';
import KitDemo from 'Pages/Lightwell/KitDemo/KitDemo';
import { LwErrorState } from 'kit/components/primitives';
import { LwPageHeader } from 'kit/components/assemblies';

export default function LightwellApp() {
  const pageSafe = usePageSafe();
  const { hideGlobalFilter } = useChrome();
  const { features, permissionsError, rbac } = useAppContext();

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

  // Run in parallel with features/RBAC; the guard only gates when the toggle is on.
  useTermsRequired();

  const demoRoutes = (
    <>
      <Route index element={<RepositoriesTable />} />
      <Route path=':repoName/:group/:packageName' element={<PackageDetails />} />
      <Route path=':repoName/:packageName' element={<PackageDetails />} />
      <Route path=':repoName' element={<PackagesTable />} />
    </>
  );

  const liveRoutes = (
    <>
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
      {/* Kit demo walkthrough — the kit skill's smoke route. */}
      <Route path='demo-proof' element={<KitDemo />} />
      <Route path=':repoName/:group/:packageName' element={<PackageDetails />} />
      <Route path=':repoName/:packageName' element={<PackageDetails />} />
      <Route path=':repoName' element={<PackagesTable />} />
      <Route path='*' element={<LightwellNotFound />} />
    </>
  );

  const withTerms = (routes: ReactNode) =>
    termsEnabled ? <Route element={<TermsGuard />}>{routes}</Route> : routes;

  return (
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
      ) : rbac && !rbac.repoRead ? (
        <LwPageHeader hero>
          <LwErrorState
            titleText='You do not have permission to access Lightwell'
            bodyText='Contact your Organization Administrator to request access.'
          />
        </LwPageHeader>
      ) : (
        <Routes>
          {/* Demo routes keep their own layout — no live subnav */}
          <Route path='demo' element={<LightwellDemoLayout />}>
            <Route element={<StartupGate />}>{withTerms(demoRoutes)}</Route>
          </Route>
          {/* Live routes share LightwellLayout which renders the subnav inside pf-v6-c-page__main */}
          <Route element={<LightwellLayout />}>
            <Route element={<StartupGate />}>{withTerms(liveRoutes)}</Route>
          </Route>
        </Routes>
      )}
    </ErrorPage>
  );
}
