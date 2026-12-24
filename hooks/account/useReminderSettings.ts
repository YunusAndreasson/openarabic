import { useEffect, useEffectEvent, useRef } from 'react';
import { Linking } from 'react-native';

import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { useNotificationPermission } from '@/hooks/notifications/useNotificationPermission';
import { analytics } from '@/services/analytics';
import { ensurePermissions } from '@/services/notificationService';
import { recordSettingsReminderChoice } from '@/services/reviewReminderJourney';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { reminderClockSet, remindersToggled } from '@/store/settingsSlice';
import { handleError } from '@/utils/errorHandling';
import { lightFeedback } from '@/utils/haptics';
import { recordAccepted } from '@/utils/notificationPromptStorage';
import { showAlert } from '@/utils/showAlert';

/** iOS never re-prompts, so a refused reminder toggle can only point at Settings. */
function showEnableNotificationsAlert(onOpenSettings: () => void): void {
  showAlert(
    STRINGS.ENABLE_NOTIFICATIONS,
    STRINGS.TURN_ON_NOTIFICATIONS,
    [
      { text: STRINGS.CANCEL, style: 'cancel' },
      { text: STRINGS.OPEN_SETTINGS, onPress: onOpenSettings },
    ],
    { cancelable: true },
  );
}

/**
 * Review reminders as they really are.
 *
 * A reminder needs two yeses: the learner's, stored here, and the phone's, which
 * can be taken back in system settings at any time. The switch shows both
 * together, or it says "on" over reminders that never come.
 */
export const useReminderSettings = () => {
  const dispatch = useAppDispatch();
  const reminderTime = useAppSelector(state => state.settings.reminderTime);
  const { user } = useAuth();
  const { status, refresh } = useNotificationPermission();
  // Sent to system settings to allow notifications: coming back with them on
  // finishes what the learner asked for.
  const awaitingPermission = useRef(false);

  // Not known yet, or no way to ask: the stored choice is the best answer.
  const isBlocked = status === 'denied' || status === 'undetermined';

  const askForPermissionInSettings = () => {
    showEnableNotificationsAlert(() => {
      awaitingPermission.current = true;
      void Linking.openSettings();
    });
  };

  const handleReminderToggle = async (enabled: boolean) => {
    if (enabled) {
      try {
        const granted = await ensurePermissions({ source: 'settings', primed: false });
        refresh();

        if (!granted) {
          askForPermissionInSettings();
          return;
        }
      } catch (error) {
        void handleError(error, { showToast: false });
        askForPermissionInSettings();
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
  };

  const finishTurningOn = useEffectEvent(() => {
    if (!awaitingPermission.current) return;
    awaitingPermission.current = false;
    void handleReminderToggle(true);
  });
  useEffect(() => {
    if (status === 'granted') finishTurningOn();
  }, [status]);

  const handleTimeSet = (hour: number, minute: number) => {
    dispatch(reminderClockSet({ hour, minute }));
  };

  return {
    reminderTime,
    remindersOn: reminderTime.enabled && !isBlocked,
    /** Wanted, but the phone's own switch is off. */
    remindersBlocked: reminderTime.enabled && status === 'denied',
    handleReminderToggle,
    handleTimeSet,
  };
};
