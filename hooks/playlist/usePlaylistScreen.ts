import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

import { useToast } from '@/components/providers';
import { STRINGS } from '@/constants/strings';
import { useReadingListMutations } from '@/hooks/articles/useReadingListMutations';
import { useStartArticlePlayback } from '@/hooks/audio/useStartArticlePlayback';
// Use direct service access to avoid frequent parent re-renders from time updates
import { useAuth } from '@/hooks/auth/useAuth';
import { useSortedEnhancedTracks } from '@/hooks/playlist/useSortedEnhancedTracks';
import { enhancedAudioService } from '@/services/audioPlaylist';
import { simpleAudioService } from '@/services/audioPlayer';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { guestArticleRemoved } from '@/store/guestLibrarySlice';
import { removeFromCustomOrder } from '@/store/playlistSlice';
import { selectAudioLanguage } from '@/store/settingsSlice';
import type { ArticleId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import { isAudioBusy, stopNonPlaylistAudioSafely } from '@/utils/audioUtils';
import { commitFeedback, selectionFeedback, warningFeedback } from '@/utils/haptics';

/**
 * Official React Query pattern for refetching on screen focus
 * Skips the first focus (mount) and refetches on subsequent focuses
 * Automatically respects query's staleTime configuration
 */
function useRefreshOnFocus<T>(refetch: () => Promise<T>, enabled: boolean) {
  const firstTimeRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (firstTimeRef.current) {
        firstTimeRef.current = false;
        return;
      }
      if (enabled) void refetch();
    }, [refetch, enabled]),
  );
}

export const usePlaylistScreen = () => {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const audioPreference = useAppSelector(selectAudioLanguage);
  const startArticlePlayback = useStartArticlePlayback();
  const { showToast } = useToast();

  const { readingListQuery, sortedReadingList, enhancedTracksQuery, sortedEnhancedTracks } =
    useSortedEnhancedTracks();
  // The query's `placeholderData: []` makes v5 report success before the first
  // fetch lands, so `isLoading` never turns true and an empty placeholder reads
  // as an empty playlist. While the placeholder is what's showing, the real list
  // is not known yet.
  const pausedFirstLoad = !!user && readingListQuery.isPlaceholderData && readingListQuery.isPaused;
  const isReadingListLoading =
    !!user && readingListQuery.isPlaceholderData && !readingListQuery.isPaused;
  const { error: enhancedTracksError } = enhancedTracksQuery;

  const shouldShowInitialLoading = useMemo(() => {
    return isReadingListLoading && sortedReadingList.length === 0;
  }, [isReadingListLoading, sortedReadingList.length]);

  // A failed first load has nothing to show. Without this it fell through to
  // the empty state and its "add beginner articles" seed.
  const readingListLoadFailed =
    (readingListQuery.isError || pausedFirstLoad) && sortedReadingList.length === 0;
  const retryReadingList = readingListQuery.refetch;

  // Refetch on screen focus using official React Query pattern
  // Automatically respects staleTime (5 minutes) - no manual throttling needed
  useRefreshOnFocus(readingListQuery.refetch, !!user);
  useRefreshOnFocus(enhancedTracksQuery.refetch, !!user);

  // The playlist's delete is the reader's bookmark removal — the same
  // mutation — so it gets the same analytics, the same refresh of everything
  // the list feeds (the tracks in every audio language included), and the same
  // offline queueing: a delete made offline lands when the connection returns.
  const { removeFromReadingListMutation } = useReadingListMutations();

  const handleDelete = async (articleId: ArticleId) => {
    // The row goes at once, so the haptic does too.
    commitFeedback();
    if (!user?.id) {
      dispatch(guestArticleRemoved(articleId));
      return;
    }
    try {
      await removeFromReadingListMutation.mutateAsync({ userId: user.id, articleId });
      dispatch(removeFromCustomOrder(articleId));
    } catch {
      // The mutation has reported it. This tells the learner why the row is back.
      warningFeedback();
      showToast(STRINGS.READ_LATER_FAILED, undefined, ToastType.ERROR);
    }
  };

  const handleArticlePlay = useCallback(
    async (articleId: ArticleId) => {
      const status = simpleAudioService.getStatus();
      // Busy only guards a double tap on the track that is still loading. A tap on
      // another row always wins: play() supersedes the load in flight, and a status
      // left reading 'buffering' must never swallow every later tap.
      if (isAudioBusy() && status.currentTrack?.articleId === articleId) return;

      if (status.playing && status.currentTrack?.articleId === articleId) {
        selectionFeedback();
        await simpleAudioService.stop();
        return;
      }

      // Play from tapped article (Spotify-style): start playlist from this position
      selectionFeedback();
      const startIndex = sortedEnhancedTracks.findIndex(t => t.articleId === articleId);
      if (startIndex !== -1) {
        await startArticlePlayback(sortedEnhancedTracks, { source: 'playlist_row', startIndex });
        return;
      }

      // The tracks have not caught up with the list yet (an article saved a
      // moment ago): build this one from the list's own copy of the article,
      // rather than downloading the whole article again to read five fields.
      const article = sortedReadingList.find(item => item.article_id === articleId)?.articles;
      const track = await enhancedAudioService.generateEnhancedAudioTrack(
        articleId,
        audioPreference,
        article,
      );
      // On failure the service already showed an error toast
      if (!track) return;
      await startArticlePlayback([track], { source: 'playlist_row' });
    },
    [sortedEnhancedTracks, sortedReadingList, audioPreference, startArticlePlayback],
  );

  // Clean up leaked non-playlist audio when the screen loses focus.
  // Playlist playback deliberately survives tab switches (podcast-style) —
  // the global MiniPlayer is its control surface.
  useFocusEffect(
    useCallback(() => {
      return () => {
        void stopNonPlaylistAudioSafely();
      };
    }, []),
  );

  return {
    sortedReadingList,
    shouldShowInitialLoading,
    isReadingListLoading,
    readingListLoadFailed,
    retryReadingList,
    handleArticlePlay,
    handleDelete,
    enhancedTracksError,
  };
};
