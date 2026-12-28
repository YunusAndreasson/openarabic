import { router, usePathname, useSegments } from 'expo-router';
import { memo } from 'react';

import { ARTICLE_ROUTE_PREFIX } from '@/constants/routes';
import type { ArticleId } from '@/types/branded.types';
import { getArticleRoute } from '@/utils/routeBuilders';
import { useAudioProgress, useGlobalAudioState } from '@/hooks/audio/useGlobalAudioState';
import { useShouldShowMiniPlayer } from '@/hooks/audio/useShouldShowMiniPlayer';

import { MiniPlayer } from './MiniPlayer';
import type { MiniPlayerPlacement } from './MiniPlayer';

export interface GlobalMiniPlayerProps {
  /**
   * `root` — the app-wide overlay mounted next to the navigator in `app/_layout`.
   * `screen` — mounted by a screen that is presented as a native modal.
   */
  readonly placement?: MiniPlayerPlacement;
}

export const GlobalMiniPlayer = memo(function GlobalMiniPlayer({
  placement = 'root',
}: GlobalMiniPlayerProps) {
  const globalAudioState = useGlobalAudioState();
  const { position, duration } = useAudioProgress();
  const shouldShow = useShouldShowMiniPlayer();
  const pathname = usePathname();
  const segments = useSegments();

  // The root overlay belongs to the tabs: it floats above their bar. Every other
  // root route stands it down.
  //   - The article reader mounts its own `placement="screen"` instance. On iOS a
  //     modal is a view controller above the whole React root view, so no zIndex
  //     could lift this one over it.
  //   - On Android a modal or form sheet does not get a window of its own, so this
  //     drew over the sheet's buttons, and over a review it hung in mid-air above
  //     a tab bar that was not there.
  const isOutsideTabs = placement === 'root' && segments[0] !== '(tabs)';

  if (isOutsideTabs || !shouldShow || !globalAudioState.currentArticle) {
    return null;
  }

  const article = globalAudioState.currentArticle;
  // On the playing article's own reader the body has nowhere to go. Any other
  // screen — another article's reader included — opens it.
  const isOnArticleReader = pathname === `${ARTICLE_ROUTE_PREFIX}${article.id}`;
  const handleOpenArticle = () => {
    router.push(getArticleRoute(article.id as ArticleId, { source: 'mini_player' }));
  };

  return (
    <MiniPlayer
      placement={placement}
      article={article}
      isTimerActive={globalAudioState.isTimerActive}
      position={position}
      duration={duration}
      queuePosition={globalAudioState.queuePosition}
      isPlaying={globalAudioState.playing || globalAudioState.isLoading}
      onTogglePause={globalAudioState.onTogglePause}
      onStop={globalAudioState.onStop}
      onOptionsPress={globalAudioState.onOptionsPress}
      onOpenArticle={isOnArticleReader ? undefined : handleOpenArticle}
    />
  );
});

GlobalMiniPlayer.displayName = 'GlobalMiniPlayer';
