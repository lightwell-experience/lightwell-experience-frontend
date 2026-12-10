import { useQuery } from '@tanstack/react-query';
import { Outlet, useLocation } from 'react-router-dom';

import { useLightwellRootPath } from 'Hooks/Lightwell/navigation/useLightwellRootPath';
import { useAppContext } from 'middleware/AppContext';
import {
  LIGHTWELL_DEMO_FEATURE_NAME,
  LIGHTWELL_FEATURE_NAME,
  LIGHTWELL_USE_MOCK,
} from 'Pages/Lightwell/constants';
import { useLightwellDemo } from 'Pages/Lightwell/LightwellDemoContext';
import { getLightwellBrowserRepositories } from 'services/Content/ContentApi';
import { LIGHTWELL_BROWSER_REPOSITORIES_KEY } from 'services/Content/ContentQueries';
import { useUserPreferencesQuery } from 'services/Lightwell/UserPreferencesQueries';
import { useNotificationSubscriptionsQuery } from 'services/Notifications/NotificationsQueries';
import StartupSkeleton from './StartupSkeleton';

const usePrefetchRepositories = () => {
  const isDemo = useLightwellDemo();
  const rootPath = useLightwellRootPath();
  const { pathname } = useLocation();
  const featureName = isDemo ? LIGHTWELL_DEMO_FEATURE_NAME : LIGHTWELL_FEATURE_NAME;
  const isRepositoriesRoute = pathname.replace(/\/$/, '') === rootPath;

  useQuery({
    queryKey: [LIGHTWELL_BROWSER_REPOSITORIES_KEY, featureName],
    queryFn: () => getLightwellBrowserRepositories({ feature_name: featureName }),
    staleTime: 20000,
    enabled: !LIGHTWELL_USE_MOCK && isRepositoriesRoute,
  });
};

// Prefetch notification data during the gate so the Email alerts column is ready with the table.
const usePrefetchNotifications = () => {
  const isDemo = useLightwellDemo();
  const rootPath = useLightwellRootPath();
  const { pathname } = useLocation();
  const { features } = useAppContext();
  const isRepositoriesRoute = pathname.replace(/\/$/, '') === rootPath;
  const enabled =
    !LIGHTWELL_USE_MOCK &&
    !isDemo &&
    isRepositoriesRoute &&
    !!features?.lightwellnotifications?.accessible;

  useUserPreferencesQuery(enabled);
  useNotificationSubscriptionsQuery('lightwell', 'lightwell', enabled);
};

const StartupGate = () => {
  const { isFetchingPermissions } = useAppContext();
  usePrefetchRepositories();
  usePrefetchNotifications();

  return isFetchingPermissions ? <StartupSkeleton /> : <Outlet />;
};

export default StartupGate;
