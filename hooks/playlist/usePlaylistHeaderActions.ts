import { useState } from 'react';

import { useToast } from '@/components/providers';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { DEFAULT_TOAST_DURATION } from '@/constants/animation';
import { STRINGS } from '@/constants/strings';
import { useStartArticlePlayback } from '@/hooks/audio/useStartArticlePlayback';
import { useSortedEnhancedTracks } from '@/hooks/playlist/useSortedEnhancedTracks';
import { analytics } from '@/services/analytics';
import { ToastType } from '@/types/enums';
import { isAudioBusy } from '@/utils/audioUtils';
import { selectionFeedback } from '@/utils/haptics';
import { shuffleArray } from '@/utils/list';

/**
 * Hook for playlist header actions (Play all and Shuffle).
 *
 * Play all plays the tracks in the order the screen below shows them (see
 * useSortedEnhancedTracks), Shuffle in any order, both through the same start path as the rest of the app.
 */
export function usePlaylistHeaderActions() {
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const { sortedEnhancedTracks } = useSortedEnhancedTracks();
  const startArticlePlayback = useStartArticlePlayback();

  const play = async (shuffled: boolean) => {
    if (isLoading || isAudioBusy()) return;

    if (!sortedEnhancedTracks.length) {
      showToast(STRINGS.PLAY_ALL_NOTHING_TO_PLAY, DEFAULT_TOAST_DURATION, ToastType.INFO);
      return;
    }

    setIsLoading(true);
    selectionFeedback();

    void analytics.track(ANALYTICS_EVENTS.AUDIO_PLAY_ALL_STARTED, {
      article_count: sortedEnhancedTracks.length,
      source: 'header_button',
      shuffle_enabled: shuffled,
    });

    const tracksToPlay = shuffled ? shuffleArray(sortedEnhancedTracks) : sortedEnhancedTracks;
    // Never rejects, so the spinner always comes back down.
    await startArticlePlayback(tracksToPlay, { source: 'header_button' });
    setIsLoading(false);
  };

  return {
    handlePlayAll: () => play(false),
    handleShuffle: () => play(true),
    /** One track has only one order. */
    canShuffle: sortedEnhancedTracks.length > 1,
    isLoading,
  };
}
