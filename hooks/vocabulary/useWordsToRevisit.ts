import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fsrsQueries, gated } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';

import { useAuth } from '@/hooks/auth/useAuth';
import type { StudyWord } from '@/types/vocabulary.types';
import { firstLoadError } from '@/utils/firstLoadError';
import { isLeechWord, rankStrugglingWords } from '@/utils/leechUtils';

interface UseWordsToRevisitResult {
  /** The ranked top slice — at most `LEECH_LIST_LIMIT`. */
  leeches: StudyWord[];
  /**
   * How many leeches there actually are.
   *
   * Separate from `leeches.length` because the list is capped and the truth is
   * not. The practice tile already learned this the hard way — counting with
   * `rankStrugglingWords` told a learner with 47 leeches that they had 20 — and
   * the sheet had the same hole one level down: twenty rows, no sign that
   * anything was missing, and no way to reach the rest.
   */
  totalCount: number;
  isLoading: boolean;
  /** Set only while there are no words to show: a failed refresh keeps the last ones. */
  loadError: string | undefined;
  retry: () => void;
}

/**
 * Surfaces the user's "words to revisit" (leeches) — the studied words they
 * forget most, ranked by lapses then difficulty. Reuses the shared FSRS word
 * cache (no extra network round-trip) and applies the pure `rankStrugglingWords`
 * ranking client-side.
 */
export function useWordsToRevisit(): UseWordsToRevisitResult {
  const { user } = useAuth();
  const query = useQuery(gated(fsrsQueries.all, user?.id));
  const { data: allWords, isLoading, refetch } = query;

  // Filtered ONCE, then counted and ranked off the same array. `allWords` pages
  // the whole table for a heavy account, and `rankStrugglingWords` runs this very
  // predicate internally before throwing the length away — so counting
  // separately walked every word twice with the same test.
  const { leeches, totalCount } = useMemo(() => {
    const struggling = (allWords ?? []).filter(isLeechWord);
    return { leeches: rankStrugglingWords(struggling), totalCount: struggling.length };
  }, [allWords]);

  return {
    leeches,
    totalCount,
    isLoading,
    loadError: firstLoadError(query, STRINGS.FAILED_TO_LOAD_WORDS_TO_REVISIT),
    retry: () => void refetch(),
  };
}
