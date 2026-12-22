import { useIsFocused, router } from 'expo-router';
import { useCallback, useEffect, useState, type JSX } from 'react';

import { HeaderPrimaryAction } from '@/components/ui';
import { PRACTICE_DUE_WORDS_LIMIT } from '@/constants/queries';
import { peekFirstReview, resumeFirstReview, type FirstReview } from '@/services/firstReview';
import { getSingleWordReviewRoute } from '@/utils/routeBuilders';
import type { RootId } from '@/types/branded.types';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth';
import { useDueWordsCount, useHasStudyWords } from '@/hooks/vocabulary/useFSRSQueries';

const lookedUp = (owner: string, review: FirstReview | undefined) => ({
  owner,
  root: review && review.step !== 'complete' ? review.word.rootId : undefined,
});

/**
 * The Practice tab's primary header action — starts a review session.
 *
 * The screen title supplies the context for Start. Continue only appears
 * when tapping it will resume an unfinished first review. Once caught up,
 * learners can browse articles to find more words.
 *
 * Reads its own queries rather than taking props, like `DictionaryButton`
 * beside it: on Android the layout mounts it, with no access to the screen's
 * state (see `HeaderPrimaryAction`).
 */
export function ReviewButton(): JSX.Element | null {
  const { session } = useAuth();
  const userId = session?.user?.id;

  const focused = useIsFocused();
  // The app preloader has usually read this by now. Waiting for storage here
  // put Start in the header a moment after the rest of the screen.
  const [pending, setPending] = useState<{ owner: string; root?: RootId } | undefined>(() => {
    const known = userId ? peekFirstReview(userId) : undefined;
    return userId && known ? lookedUp(userId, known.review) : undefined;
  });
  useEffect(() => {
    if (!focused || !userId) return;
    let active = true;
    void resumeFirstReview(userId)
      .then(review => {
        if (active) setPending(lookedUp(userId, review));
      })
      .catch(() => {
        if (active) setPending({ owner: userId });
      });
    return () => {
      active = false;
    };
  }, [focused, userId]);
  const resumeRoot = pending?.owner === userId ? pending?.root : undefined;
  const hasStudyWords = useHasStudyWords(userId);
  const dueWordsCount = useDueWordsCount({ userId, limit: PRACTICE_DUE_WORDS_LIMIT });

  const handleStartReview = useCallback(() => {
    router.push(resumeRoot ? getSingleWordReviewRoute(resumeRoot) : ROUTE_PATHS.REVIEW);
  }, [resumeRoot]);

  const handleBrowseArticles = useCallback(() => router.navigate(ROUTE_PATHS.EXPLORE_TAB), []);

  // Wait for this account's first lookup so Start never flashes before Continue.
  if (!userId || pending?.owner !== userId) return null;

  // No words saved yet — the screen is showing its empty state, which carries
  // its own call to action. A second one in the header would compete with it.
  if (!hasStudyWords && !resumeRoot) {
    return null;
  }

  const hasDueWords = !!resumeRoot || dueWordsCount > 0;

  return (
    <HeaderPrimaryAction
      title={
        resumeRoot ? STRINGS.CONTINUE : hasDueWords ? STRINGS.REVIEW_CTA : STRINGS.BROWSE_ARTICLES
      }
      onPress={hasDueWords ? handleStartReview : handleBrowseArticles}
    />
  );
}
