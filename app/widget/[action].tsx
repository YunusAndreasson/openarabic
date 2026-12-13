import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Platform } from 'react-native';
import { currentReminderSession } from '@/services/reviewReminderJourney';
import { useEffect, useRef } from 'react';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { ROUTE_PATHS } from '@/constants/routes';
import { widgetBridge } from '@/services/widgets/native';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import type { ArticleId, RootId } from '@/types/branded.types';
import { getArticleRoute, getWordDetailRoute } from '@/utils/routeBuilders';
import { getPublicWidgetArticleRoute } from '@/services/widgets/publicArticleRoute';
import { parsePositiveIntParam } from '@/utils/routeParams';

export default function WordWidgetLink() {
  const { action, v, p, r, a, s } = useLocalSearchParams<{
    action: string;
    v?: string;
    p?: string;
    r?: string;
    a?: string;
    s?: string;
  }>();
  const { user, isLoading } = useAuth();
  const owner = user?.id;
  const logged = useRef(false);
  const streak = action === 'streak';
  const practice = streak || action === 'practice';
  const word = action === 'word';
  const passage = action === 'passage';
  const targeted = word || passage;
  const verified = !!(
    !isLoading &&
    (targeted || practice) &&
    owner &&
    v &&
    widgetBridge?.matchesOwner(owner, v)
  );
  const destination = practice ? ROUTE_PATHS.PRACTICE_TAB : ROUTE_PATHS.EXPLORE_TAB;
  const rootId = verified ? parsePositiveIntParam<RootId>(r) : undefined;
  const articleId = verified ? parsePositiveIntParam<ArticleId>(a) : undefined;
  const target =
    word && rootId
      ? getWordDetailRoute(rootId)
      : passage && articleId
        ? getArticleRoute(articleId, {
            sentenceId: parsePositiveIntParam(s),
            disableAutoScroll: true,
            source: 'word',
          })
        : targeted && (!v || verified) && typeof p === 'string' && /^\d+\.\d+$/.test(p)
          ? getPublicWidgetArticleRoute(p, word)
          : undefined;
  useEffect(() => {
    if (isLoading || logged.current || !(targeted || action === 'read' || practice)) return;
    logged.current = true;
    void analytics.track(ANALYTICS_EVENTS.WIDGET_OPENED, {
      destination: target?.pathname ?? destination,
      ...(streak ? { widget_type: 'StudyStreak' } : {}),
      platform: Platform.OS,
      edition: verified ? 'personal' : 'public',
      foreground_session_id: currentReminderSession(),
    });
    // Pop any previous sheet or review above the tabs on a warm launch.
    // On a cold launch dismissTo replaces the link with the dashboard.
    if (practice) router.dismissTo(ROUTE_PATHS.PRACTICE_TAB);
  }, [action, practice, streak, isLoading, destination, targeted, target, verified]);
  return isLoading || practice ? null : <Redirect href={target ?? destination} />;
}
