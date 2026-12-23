import { publicArticleCache } from '@/services/publicArticleCache';
import { accountTeardown } from '@/services/accountLifecycle';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { useToast } from '@/components/providers';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { readingProgressQueries } from '@/constants/queries';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useAudioCache } from '@/hooks/audio/useAudioCache';
import { recordSettingsReminderChoice } from '@/services/reviewReminderJourney';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import { ensurePermissions } from '@/services/notificationService';
import { ReadingProgressService } from '@/services/readingProgress';
import { guestProgressReset } from '@/store/guestLibrarySlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { reminderClockSet, remindersToggled } from '@/store/settingsSlice';
import { ToastType } from '@/types/enums';
import { formatBytes } from '@/utils/cacheUtils';
import { handleError } from '@/utils/errorHandling';
import { fillTemplate } from '@/utils/fillTemplate';
import { lightFeedback } from '@/utils/haptics';
import { recordAccepted } from '@/utils/notificationPromptStorage';
import { flushPersistedQueryCache } from '@/utils/queryPersistence';
import { showAlert } from '@/utils/showAlert';

/** iOS never re-prompts, so a refused reminder toggle can only point at Settings. */
function showEnableNotificationsAlert(): void {
  showAlert(
    STRINGS.ENABLE_NOTIFICATIONS,
    STRINGS.TURN_ON_NOTIFICATIONS,
    [
      { text: STRINGS.CANCEL, style: 'cancel' },
      { text: STRINGS.OPEN_SETTINGS, onPress: () => void Linking.openSettings() },
    ],
    { cancelable: true },
  );
}

export const useAccountScreen = () => {
  const dispatch = useAppDispatch();
  const reminderTime = useAppSelector(state => state.settings.reminderTime);
  const { clearCache, getCacheSize } = useAudioCache();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [cacheSize, setCacheSize] = useState<number>(0);
  // The session's user is enough: the screen shows only which address is
  // signed in. A fresh `getUser()` round trip used to run on every visit, for
  // the "member since" date the account card no longer shows.
  const { user } = useAuth();

  // Load cache size on component mount
  useEffect(() => {
    const loadCacheSize = async () => {
      try {
        const audioSize = await getCacheSize();
        setCacheSize(audioSize + publicArticleCache.size());
      } catch (error) {
        void handleError(error, { showToast: false });
      }
    };

    void loadCacheSize();
  }, [getCacheSize]);

  // Clear all caches: audio files, query data, and persisted storage. With
  // nothing cached the row is not pressable at all (see AppSection), so the
  // guard only covers a stale caller.
  const handleClearCache = useCallback(async () => {
    if (cacheSize === 0) return;

    showAlert(
      STRINGS.CLEAR_CACHE,
      fillTemplate(STRINGS.CLEAR_CACHE_CONFIRMATION, { size: formatBytes(cacheSize) }),
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.CLEAR,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                // Clear audio cache
                await clearCache();
                publicArticleCache.clear();
                setCacheSize(0);

                // Drop every cached query nothing on screen is using — but only
                // the queries. A paused mutation is a write the server has not
                // seen yet (an offline review grade, a word saved on the
                // train), and `clear()` empties the mutation cache too,
                // discarding it for good.
                //
                // The tabs stay mounted behind this one. Removing a query under
                // them cut them off from every later update, so theirs are
                // refreshed in place.
                queryClient.removeQueries({ type: 'inactive' });
                void queryClient.invalidateQueries({ type: 'active' });

                // Overwrite the persisted copy with what is left, including
                // those pending writes, so they still resume after a restart.
                await flushPersistedQueryCache(queryClient);

                // No success dialog: the row's own size line already turns
                // into "Nothing to clear", which is the confirmation.
                lightFeedback();
              } catch (error) {
                showAlert(STRINGS.FAILED_TO_CLEAR_OFFLINE_CACHE, STRINGS.PLEASE_TRY_AGAIN);
                void handleError(error, { showToast: false });
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  }, [cacheSize, clearCache, queryClient]);

  const handleSignOut = useCallback(() => {
    // Sign-out drops writes still waiting for a connection, so say so first.
    const unsynced = queryClient
      .getMutationCache()
      .getAll()
      .some(mutation => mutation.state.isPaused);
    showAlert(
      STRINGS.SIGN_OUT,
      unsynced ? STRINGS.SIGN_OUT_UNSYNCED : STRINGS.SIGN_OUT_CONFIRMATION,
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.SIGN_OUT,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                if (!user) return;
                await accountTeardown.begin(user.id, 'signOut');
              } catch (error) {
                showAlert(
                  STRINGS.FAILED_TO_SIGN_OUT,
                  error instanceof Error ? error.message : STRINGS.PLEASE_TRY_AGAIN,
                );
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  }, [queryClient, user]);

  const handleResetReadingProgress = () => {
    // No haptic here: opening a confirmation is not an error. The alert's red
    // button carries the warning.
    showAlert(
      STRINGS.RESET_READING_PROGRESS,
      STRINGS.THIS_WILL_DELETE_ALL_READING_PROGRESS,
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.RESET,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                // Delete all reading progress from database (or reset to 0 if RLS blocks DELETE)
                if (!user) {
                  dispatch(guestProgressReset());
                  lightFeedback();
                  showToast(
                    STRINGS.READING_PROGRESS_RESET_SUCCESSFULLY,
                    undefined,
                    ToastType.SUCCESS,
                  );
                  return;
                }
                await ReadingProgressService.deleteAllProgress(user.id);
                // The device's guest copy too, or the old positions come back on
                // sign-out and are imported into the next account.
                dispatch(guestProgressReset());

                // Reset, not invalidate: the old positions must not stay on
                // screen while the refetch is in flight, so the entries go back
                // to their initial state and every mounted one refetches the
                // fresh (empty or reset) rows. Removing them and then calling
                // refetchQueries — as this did — refetched nothing: refetch only
                // touches entries that exist, and removal had just deleted them.
                await Promise.all([
                  queryClient.resetQueries({
                    queryKey: readingProgressQueries.bulk(user.id).queryKey,
                  }),
                  queryClient.resetQueries({
                    queryKey: readingProgressQueries.readingList(user.id).queryKey,
                  }),
                ]);

                // A toast, not a dialog: there is nothing to answer, and the
                // settings screen itself shows no reading position to update.
                lightFeedback();
                showToast(
                  STRINGS.READING_PROGRESS_RESET_SUCCESSFULLY,
                  undefined,
                  ToastType.SUCCESS,
                );
              } catch (error) {
                showAlert(STRINGS.RESET_READING_PROGRESS_FAILED_TITLE, STRINGS.PLEASE_TRY_AGAIN);
                void handleError(error, { showToast: false });
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  };

  const handleReminderToggle = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        try {
          const granted = await ensurePermissions({ source: 'settings', primed: false });

          if (!granted) {
            showEnableNotificationsAlert();
            return;
          }
        } catch (error) {
          void handleError(error, { showToast: false });
          showEnableNotificationsAlert();
          return;
        }

        // The user made the choice here — the completion-screen priming card
        // should never ask again.
        void recordAccepted();
      }

      // useSmartNotifications watches this setting and reschedules the plan.
      if (user?.id) await recordSettingsReminderChoice(user.id, enabled).catch(() => undefined);
      dispatch(remindersToggled(enabled));
      void analytics.track(ANALYTICS_EVENTS.SMART_REMINDERS_TOGGLED, { enabled });
      lightFeedback();
    },
    [dispatch, user],
  );

  const handleTimePickerOpen = useCallback(() => {
    setShowTimePicker(true);
  }, []);

  const handleTimePickerClose = useCallback(() => {
    setShowTimePicker(false);
  }, []);

  const handleTimeSet = useCallback(
    (hour: number, minute: number) => {
      dispatch(reminderClockSet({ hour, minute }));
      lightFeedback();
    },
    [dispatch],
  );

  const handleSupportContact = useCallback(() => {
    router.push(ROUTE_PATHS.ACCOUNT_FEEDBACK);
  }, []);

  return {
    reminderTime,
    showTimePicker,
    handleTimePickerOpen,
    handleTimePickerClose,
    handleTimeSet,
    handleReminderToggle,
    handleSignOut,
    handleResetReadingProgress,
    handleSupportContact,
    user,
    handleClearCache,
    cacheSize,
  };
};
