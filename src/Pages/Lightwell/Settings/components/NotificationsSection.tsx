import { Button, Content, Spinner } from '@patternfly/react-core';
import { isEqual } from 'lodash';
import { createUseStyles } from 'react-jss';
import { useEffect, useState } from 'react';

import { useSetUserPreferencesMutation } from 'services/Lightwell/UserPreferencesQueries';
import { DEFAULT_LIGHTWELL_NOTIFICATION_PREFS, type LightwellNotificationPrefs } from '../../constants';
import { useLightwellDemo } from '../../LightwellDemoContext';
import NotificationPreferencesContent from '../../Repositories/components/NotificationPreferencesContent';
import {
  mapSeveritiesToApi,
  useLightwellRepoNotifications,
} from '../../Repositories/hooks/useLightwellRepoNotifications';
import { useLightwellNotificationPrefs } from '../../Repositories/hooks/useLightwellNotificationPrefs';

const useStyles = createUseStyles({
  root: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--lg)',
  },
  spinner: {
    display: 'flex',
    justifyContent: 'center',
  },
});

type NotificationsSectionProps = {
  isDrawerOpen: boolean;
};

const NotificationsSection = ({ isDrawerOpen }: NotificationsSectionProps) => {
  const classes = useStyles();
  const [preferences, setPreferences] = useState<LightwellNotificationPrefs>(
    DEFAULT_LIGHTWELL_NOTIFICATION_PREFS,
  );

  const isDemo = useLightwellDemo();
  const { prefs, isLoading, isError } = useLightwellNotificationPrefs(isDrawerOpen);
  const { mutateAsync, isPending } = useSetUserPreferencesMutation();
  const { syncAllSubscribedSeverities } = useLightwellRepoNotifications(isDrawerOpen);

  const storedPreferences = prefs ?? DEFAULT_LIGHTWELL_NOTIFICATION_PREFS;
  const hasNotChanged = isEqual(preferences, storedPreferences);
  const arePreferencesReady = isDrawerOpen && !isLoading && !isError;
  const canSave = !hasNotChanged && !isPending && arePreferencesReady;

  useEffect(() => {
    if (!arePreferencesReady) return;
    setPreferences({ enabled: storedPreferences.enabled, minimumSeverity: storedPreferences.minimumSeverity });
  }, [arePreferencesReady, storedPreferences.enabled, storedPreferences.minimumSeverity]);

  useEffect(() => {
    if (!isDrawerOpen) {
      setPreferences(DEFAULT_LIGHTWELL_NOTIFICATION_PREFS);
    }
  }, [isDrawerOpen]);

  const handleSave = async () => {
    try {
      await mutateAsync(preferences);
      if (!preferences.enabled && storedPreferences.enabled) {
        syncAllSubscribedSeverities([]);
      } else if (
        preferences.enabled &&
        preferences.minimumSeverity !== storedPreferences.minimumSeverity
      ) {
        syncAllSubscribedSeverities(mapSeveritiesToApi(preferences.minimumSeverity));
      }
    } catch {
      // Error handled by the mutation's own toast
    }
  };

  if (isLoading) {
    return (
      <div className={classes.spinner}>
        <Spinner aria-label='Loading notification preferences' size='lg' />
      </div>
    );
  }

  if (isError) {
    return (
      <Content component='p'>
        Unable to load notification preferences. Try closing and reopening the panel.
      </Content>
    );
  }

  return (
    <div className={classes.root}>
      <Content component='p'>
        Receive email alerts when vulnerability fixes are available across all connected repositories.
      </Content>
      <NotificationPreferencesContent
        preferences={preferences}
        onPreferencesChange={setPreferences}
        isReadOnly={isPending || isDemo}
      />
      <Button
        variant='primary'
        onClick={handleSave}
        isDisabled={!canSave}
        isLoading={isPending}
      >
        Save
      </Button>
    </div>
  );
};

export default NotificationsSection;
