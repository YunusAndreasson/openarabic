import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { ROUTE_PATHS } from '@/constants/routes';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import { currentReminderSession } from '@/services/reviewReminderJourney';
import { widgetBridge } from '@/services/widgets/native';

/**
 * Counts a Practice or Study streak widget tap, which `+native-intent` sends
 * straight to Review. Waits for session restoration so a cold launch is
 * counted once, with the right edition.
 */
export function useWidgetOpenTracking(widget: string | undefined, generation: string | undefined) {
  const { user, isLoading } = useAuth();
  const owner = user?.id;
  const logged = useRef(false);
  useEffect(() => {
    if (isLoading || logged.current || (widget !== 'practice' && widget !== 'streak')) return;
    logged.current = true;
    void analytics.track(ANALYTICS_EVENTS.WIDGET_OPENED, {
      destination: ROUTE_PATHS.REVIEW,
      ...(widget === 'streak' ? { widget_type: 'StudyStreak' } : {}),
      platform: Platform.OS,
      edition:
        owner && generation && widgetBridge?.matchesOwner(owner, generation)
          ? 'personal'
          : 'public',
      foreground_session_id: currentReminderSession(),
    });
  }, [widget, generation, owner, isLoading]);
}
