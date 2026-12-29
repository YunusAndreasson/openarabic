import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';

import { DEFAULT_SESSION_COOLDOWN_HOURS } from '@/constants/fsrs';
import { fsrsQueries } from '@/constants/queries';
import { audioCache } from '@/services/audioCache';
import { partitionSessionChunk } from '@/utils/fsrsSpacing';
import { generateStorageUrl } from '@/utils/storageUtils';

/** The first card, and the next two in case it is graded at once. */
const FIRST_CARDS = 3;

/**
 * Has the next review ready while the learner only looks at Practice: a due list
 * the session accepts as fresh, and the words its first cards say. Start waited for
 * both. The query and the audio cache each fetch only what they do not have.
 */
export function useReviewReady(userId: string | undefined): void {
  const queryClient = useQueryClient();

  useFocusEffect(() => {
    if (!userId) return;
    const prepare = async () => {
      const due = await queryClient.query(fsrsQueries.due(userId, DEFAULT_SESSION_COOLDOWN_HOURS));
      const { chunk } = partitionSessionChunk(due, FIRST_CARDS, Date.now());
      for (const { root } of chunk) {
        const url = generateStorageUrl('audio', root?.audio_url);
        if (url) await audioCache.getAudio(url);
      }
    };
    // The review fetches for itself whatever is missing, and reports it.
    prepare().catch(() => undefined);
  });
}
