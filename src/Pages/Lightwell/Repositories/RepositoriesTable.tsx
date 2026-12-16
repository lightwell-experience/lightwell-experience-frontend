import { EmptyStateActions, EmptyStateFooter, PageSection } from '@patternfly/react-core';
import { BellIcon } from '@patternfly/react-icons/dist/esm/icons/bell-icon';
import ExternalLinkAltIcon from '@patternfly/react-icons/dist/esm/icons/external-link-alt-icon';
import LockIcon from '@patternfly/react-icons/dist/esm/icons/lock-icon';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import {
  ContentItem,
  FilterData,
  getLightwellBrowserRepositories,
} from 'services/Content/ContentApi';
import {
  LIGHTWELL_BROWSER_REPOSITORIES_KEY,
  useContentListQuery,
} from 'services/Content/ContentQueries';

import {
  LIGHTWELL_DEMO_FEATURE_NAME,
  LIGHTWELL_FEATURE_NAME,
  LIGHTWELL_PROJECT_URL,
  LIGHTWELL_ROUTE,
  LIGHTWELL_USE_MOCK,
  lightwellReposPerPageKey,
} from '../constants';
import { useLightwellDemo } from '../LightwellDemoContext';
import {
  getDemoLightwellRepositoryList,
  getMockLightwellRepositoryList,
} from '../mockRepositories';
import {
  getEcosystemFromContentType,
  getRepositoryDescription,
  formatRepositoryName,
  getRepositoryPathSlug,
  getSlugFromRepositoryName,
  sortLightwellRepositories,
  isTechPreviewContentType,
} from '../helpers';
import ConnectRepositoryModal from './components/ConnectRepositoryModal';
import { techPreviewPopoverContent } from '../techPreview';
import { useLightwellNavigateTo } from 'Hooks/Lightwell/navigation/useLightwellNavigateTo';
import { useLightwellRootPath } from 'Hooks/Lightwell/navigation/useLightwellRootPath';
import NotificationPreferencesModal from './components/NotificationPreferencesModal';
import {
  LwButtonGroup,
  LwDataView,
  type LwDataViewItem,
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlotFooter,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies';
import { LwButton } from 'kit/components/primitives';
import { useLightwellNotificationPrefs } from './hooks/useLightwellNotificationPrefs';
import {
  mapSeveritiesToApi,
  useLightwellRepoNotifications,
} from './hooks/useLightwellRepoNotifications';
import { getRepositoryColumns } from './repositoryColumns';

/** Security levels whose repositories send new-package email alerts. */
const ALERTING_SECURITY_LEVELS = new Set<string>(['remediated', 'predisclosure']);

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

/** No repositories means the account lacks the Lightwell entitlement. */
const membersOnlyEmptyState = {
  icon: LockIcon,
  titleText: 'Lightwell members only',
  children: (
    <EmptyStateFooter>
      <EmptyStateActions>
        <LwButton
          variant='link'
          component='a'
          href={LIGHTWELL_PROJECT_URL}
          icon={<ExternalLinkAltIcon />}
          iconPosition='end'
          target='_blank'
          rel='noopener noreferrer'
        >
          Not a member? Get started
        </LwButton>
      </EmptyStateActions>
      <EmptyStateActions>
        <LwButton
          variant='link'
          component='a'
          href={`${LIGHTWELL_ROUTE}/demo`}
          icon={<ExternalLinkAltIcon />}
          iconPosition='end'
          target='_blank'
          rel='noopener noreferrer'
        >
          For a sneak peek, click here for a demo
        </LwButton>
      </EmptyStateActions>
    </EmptyStateFooter>
  ),
};

const RepositoriesTable = () => {
  const isDemo = useLightwellDemo();
  const { navigateTo } = useLightwellNavigateTo();
  const rootPath = useLightwellRootPath();
  const [perPage, setPerPage] = useState(
    () => Number(localStorage.getItem(lightwellReposPerPageKey)) || 20,
  );
  const [connectRepository, setConnectRepository] = useState<ContentItem>();
  const filters: FilterData = {
    feature_name: isDemo ? LIGHTWELL_DEMO_FEATURE_NAME : LIGHTWELL_FEATURE_NAME,
  };

  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbs = useMemo(
    () => [{ pathname: rootPath, title: 'Lightwell Repositories' }],
    [rootPath],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  const useMock = LIGHTWELL_USE_MOCK;

  const mockRepositoryListQuery = useQuery({
    queryKey: ['lightwell-repositories-mock', filters, isDemo],
    queryFn: () =>
      isDemo
        ? getDemoLightwellRepositoryList(1, 100, filters)
        : getMockLightwellRepositoryList(1, 100, filters),
    placeholderData: keepPreviousData,
    staleTime: 20000,
    enabled: useMock,
  });

  // Fetch repositories with the lightwell-network feature
  const apiRepositoryListQuery = useContentListQuery(1, 100, filters, '', [], !useMock, false, {
    queryKey: [LIGHTWELL_BROWSER_REPOSITORIES_KEY, filters.feature_name],
    queryFn: () => getLightwellBrowserRepositories(filters),
  });

  const {
    isLoading,
    isError,
    error,
    data = { data: [], meta: { count: 0, limit: 20, offset: 0 } },
  } = useMock ? mockRepositoryListQuery : apiRepositoryListQuery;

  // Repository visibility is the backend's job (OPTIONS_LIGHTWELL_IGNORE_REPOS); only order here.
  const sortedRepositories = useMemo(() => sortLightwellRepositories(data.data), [data.data]);

  if (isError) throw error;

  const countIsZero = sortedRepositories.length === 0; // Empty list signals missing Lightwell entitlement

  const {
    prefs,
    isError: isNotificationPrefsError,
    shouldExposeNotifications,
  } = useLightwellNotificationPrefs(!countIsZero);

  const {
    isRepoSubscribed,
    setRepoSubscribed,
    isLoading: isRepoNotificationsLoading,
    isError: isRepoNotificationsError,
    pendingEventType,
  } = useLightwellRepoNotifications(!countIsZero);

  const shouldShowNotificationButton = (shouldExposeNotifications && !countIsZero) || isDemo;
  const showNotificationsColumn = prefs?.enabled === true;

  const columns = useMemo(
    () =>
      getRepositoryColumns({
        showEmailAlerts: showNotificationsColumn,
        isEmailAlertsBusy: isRepoNotificationsLoading,
        isEmailAlertsDisabled: isDemo || isRepoNotificationsError,
      }),
    [showNotificationsColumn, isRepoNotificationsLoading, isDemo, isRepoNotificationsError],
  );

  const items = useMemo(
    () =>
      sortedRepositories.map((repository) => {
        const { uuid, name, content_type, security_level, package_count, version_count } =
          repository;
        const displayName = formatRepositoryName(content_type, security_level, name);
        const eventType = getRepositoryPathSlug(content_type, security_level);
        const isAlerting = ALERTING_SECURITY_LEVELS.has(security_level ?? '');
        return {
          id: uuid,
          repository: displayName,
          description: getRepositoryDescription(content_type, security_level),
          contentType: content_type,
          techPreview: isTechPreviewContentType(content_type) ? 'techPreview' : undefined,
          techPreviewPopover: techPreviewPopoverContent,
          ecosystem: getEcosystemFromContentType(content_type),
          securityLevel: security_level,
          packages: package_count,
          versions: version_count ?? 0,
          connectLabel: `Connect to ${displayName}`,
          emailAlerts: isAlerting ? isDemo || isRepoSubscribed(eventType) : undefined,
          emailAlertsLabel: `Toggle notifications for ${name}`,
          emailAlertsPending: pendingEventType === eventType,
        };
      }),
    [sortedRepositories, isDemo, isRepoSubscribed, pendingEventType],
  );

  const repositoryOf = (item: LwDataViewItem) =>
    sortedRepositories.find((repository) => repository.uuid === item.id);

  const onItemSelect = (item: LwDataViewItem, key: string) => {
    const repository = repositoryOf(item);
    if (!repository) return;
    if (key === 'connect') setConnectRepository(repository);
    else navigateTo('repositoryPackages', { repoSlug: getSlugFromRepositoryName(repository.name) });
  };

  const onItemToggle = (item: LwDataViewItem, checked: boolean) => {
    const repository = repositoryOf(item);
    if (!repository) return;
    // prefs! is safe: the toggle is only reachable when showNotificationsColumn (prefs.enabled === true)
    setRepoSubscribed(
      getRepositoryPathSlug(repository.content_type, repository.security_level),
      checked ? mapSeveritiesToApi(prefs!.minimumSeverity) : [],
    );
  };

  return (
    <>
      <LwPageHeader>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              title='Repositories'
              description='Connect to Lightwell repositories to access validated and remediated packages for your applications.'
              ouiaId='lightwell-header'
            />
            {shouldShowNotificationButton ? (
              <PageChromeSlotFooter>
                <LwButtonGroup>
                  <NotificationPreferencesModal>
                    <LwButton
                      variant='primary'
                      aria-label='Notification preferences'
                      ouiaId='lightwell-notification-preferences-button'
                      icon={<BellIcon />}
                      {...(!isDemo && { isDisabled: isNotificationPrefsError })}
                    >
                      Notifications
                    </LwButton>
                  </NotificationPreferencesModal>
                </LwButtonGroup>
              </PageChromeSlotFooter>
            ) : null}
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>
      <PageSection hasBodyWrapper={false}>
        <LwDataView
          aria-label='Lightwell repositories table'
          ouiaId='lightwell-repositories-table'
          containerOuiaId='lightwell-repositories-page'
          columns={columns}
          items={items}
          isResident
          isLoading={isLoading}
          pagination={{
            perPage,
            onPerPageSelect: (_event, newPerPage) => {
              localStorage.setItem(lightwellReposPerPageKey, newPerPage.toString());
              setPerPage(newPerPage);
            },
          }}
          emptyState={{ noData: membersOnlyEmptyState }}
          onItemSelect={onItemSelect}
          onItemToggle={onItemToggle}
        />
        {connectRepository ? (
          <ConnectRepositoryModal
            isOpen
            onClose={() => setConnectRepository(undefined)}
            repository={connectRepository}
          />
        ) : null}
      </PageSection>
    </>
  );
};

export default RepositoriesTable;
