import { onlineManager, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useEffect } from 'react';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { dueTimestampMs } from '@/utils/wordClassification';
import { firstLoadError } from '@/utils/firstLoadError';
import { STRINGS } from '@/constants/strings';
import { DEFAULT_SESSION_COOLDOWN_HOURS } from '@/constants/fsrs';
import {
  PRACTICE_DUE_WORDS_LIMIT,
  estimateDueWordsFromCache,
  fsrsQueries,
  gated,
} from '@/constants/queries';
import type { StudyWord } from '@/types/vocabulary.types';

function nextDueAfter(words: StudyWord[] | undefined, after: number) {
  let next = Infinity;
  for (const word of words ?? []) {
    const due = dueTimestampMs(word);
    if (due > after && due < next) next = due;
  }
  return next;
}

// The dashboard and dictionary can stay open through a short learning
// interval. Wake on the next due word without polling the server.
export function usePracticeClock(userId: string | undefined, words?: StudyWord[]) {
  const client = useQueryClient();
  const now = useFocusedLocalClock(after => nextDueAfter(words, after));

  useEffect(() => {
    if (!userId) return;
    const key = fsrsQueries.due(
      userId,
      DEFAULT_SESSION_COOLDOWN_HOURS,
      PRACTICE_DUE_WORDS_LIMIT,
    ).queryKey;
    const updated = client.getQueryState(key)?.dataUpdatedAt;
    if (updated && nextDueAfter(words, updated) <= now) {
      // A paused refetch cannot bring a newly due learning step back offline.
      if (!onlineManager.isOnline()) {
        const due = estimateDueWordsFromCache(client, userId, now);
        if (due) {
          client.setQueryData(key, due.slice(0, PRACTICE_DUE_WORDS_LIMIT));
          client.setQueryData(
            fsrsQueries.due(userId, DEFAULT_SESSION_COOLDOWN_HOURS).queryKey,
            due,
          );
        }
      }
      void client.invalidateQueries(
        { queryKey: fsrsQueries.duePrefix(userId) },
        { cancelRefetch: false },
      );
    }
  }, [client, userId, now, words]);

  return now;
}

interface UseFSRSQueriesOptions {
  userId: string | undefined;
  limit?: number;
}

function getDueWordsPlaceholder(
  queryClient: QueryClient,
  userId: string | undefined,
  limit: number | undefined,
): StudyWord[] | undefined {
  if (!userId) return undefined;
  return estimateDueWordsFromCache(queryClient, userId, Date.now())?.slice(0, limit);
}

/**
 * Centralized hook for managing FSRS word queries
 * This hook provides access to all FSRS word data with proper caching and deduplication
 */
export function useFSRSQueries({ userId, limit }: UseFSRSQueriesOptions) {
  const queryClient = useQueryClient();

  // allWordsQuery: no initialData needed — useQuery automatically reads its own cache
  const allWordsQuery = useQuery(gated(fsrsQueries.all, userId));

  // Query for due words - uses shorter stale time since it's more time-sensitive.
  // The factory owns the queryFn (conditional session cooldown included) and
  // encodes cooldown + limit in the key, so callers with different limits get
  // distinct cache entries instead of racing over one.
  const dueWordsQuery = useQuery({
    ...gated(id => fsrsQueries.due(id, DEFAULT_SESSION_COOLDOWN_HOURS, limit), userId),
    // Use allWords as placeholder while due words fetch — shows filtered data immediately
    // placeholderData (not initialData) so it doesn't create a stale cache entry
    placeholderData: () => getDueWordsPlaceholder(queryClient, userId, limit),
  });

  return {
    allWords: allWordsQuery.data,
    dueWords: dueWordsQuery.data ?? getDueWordsPlaceholder(queryClient, userId, limit),
    isLoading: allWordsQuery.isLoading || dueWordsQuery.isLoading,
    loadError: firstLoadError(allWordsQuery, STRINGS.FAILED_TO_LOAD_PRACTICE_DATA),
    isFetching: allWordsQuery.isFetching || dueWordsQuery.isFetching,
    error: allWordsQuery.error || dueWordsQuery.error || null,
  };
}

/** Subscribe only to the due-word count needed by navigation chrome. */
export function useDueWordsCount({ userId, limit }: UseFSRSQueriesOptions): number {
  const queryClient = useQueryClient();
  const query = useQuery({
    ...gated(id => fsrsQueries.due(id, DEFAULT_SESSION_COOLDOWN_HOURS, limit), userId),
    placeholderData: () => getDueWordsPlaceholder(queryClient, userId, limit),
    select: words => words.length,
  });

  return query.data ?? 0;
}

/** Subscribe only to whether a user has any saved study words. */
export function useHasStudyWords(userId: string | undefined): boolean {
  const query = useQuery({
    ...gated(fsrsQueries.all, userId),
    select: words => words.length > 0,
  });

  return query.data ?? false;
}
