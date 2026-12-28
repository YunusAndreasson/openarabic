import { router } from 'expo-router';
import { ROUTE_PATHS } from '@/constants/routes';
import { currentReminderSession } from '@/services/reviewReminderJourney';
import { recordWidgetChoice, type WidgetSurface } from '@/services/widgets/placement';

export function openWidgetGuide(surface: WidgetSurface) {
  const session = currentReminderSession();
  if (session) void recordWidgetChoice(session, 'widget', surface).catch(() => undefined);
  router.push({ pathname: ROUTE_PATHS.WIDGET_GUIDE, params: { surface } });
}
