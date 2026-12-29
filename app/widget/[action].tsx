import { Redirect, useLocalSearchParams } from 'expo-router';
import { Platform } from 'react-native';
import { currentReminderSession } from '@/services/reviewReminderJourney';
import { useEffect, useRef } from 'react';
import { ToExplore } from '@/components/common/ToExplore';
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
  const practice = action === 'streak' || action === 'practice';
  const word = action === 'word';
  const passage = action === 'passage';
  const targeted = word || passage;
  const verified = !!(!isLoading && targeted && owner && v && widgetBridge?.matchesOwner(owner, v));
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
    // Practice and streak links are counted by Review, which they open.
    if (isLoading || logged.current || practice || !(targeted || action === 'read')) return;
    logged.current = true;
    void analytics.track(ANALYTICS_EVENTS.WIDGET_OPENED, {
      destination: target?.pathname ?? ROUTE_PATHS.EXPLORE_TAB,
      platform: Platform.OS,
      edition: verified ? 'personal' : 'public',
      foreground_session_id: currentReminderSession(),
    });
  }, [action, practice, isLoading, targeted, target, verified]);
  if (isLoading) return null;
  // `+native-intent` rewrites these links to Review before they reach this
  // route; this covers an in-app navigation to the old path.
  if (practice)
    return (
      <Redirect
        href={{
          pathname: ROUTE_PATHS.REVIEW,
          params: { source: 'widget', widget: action, ...(v ? { v } : {}) },
        }}
      />
    );
  return target ? <Redirect href={target} /> : <ToExplore />;
}
