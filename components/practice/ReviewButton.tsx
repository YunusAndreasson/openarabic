import { useIsFocused, router } from 'expo-router';
import { useCallback, useEffect, useState, type JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { LAYOUT } from '@/constants/layout';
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
 * The Practice tab's one action: it starts a review session.
 *
 * It stands directly under the due count, which says what Start will start. In
 * the header it was the brightest thing on the screen and the furthest from the
 * number it acts on. Continue only appears when tapping it will resume an
 * unfinished first review. Once caught up there is nothing to start, so the
 * way to more words is offered without the fill.
 *
 * Reads its own queries rather than taking props: the dashboard, the first
 * review's receipt and the empty state all show it.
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
  // Its room is held, so the figures below do not move when it arrives.
  if (!userId || pending?.owner !== userId) {
    return hasStudyWords ? <View style={styles.room} /> : null;
  }

  // No words saved yet — the screen is showing its empty state, which carries
  // its own call to action. A second one beside it would compete with it.
  if (!hasStudyWords && !resumeRoot) {
    return null;
  }

  const hasDueWords = !!resumeRoot || dueWordsCount > 0;

  const title = resumeRoot
    ? STRINGS.CONTINUE
    : hasDueWords
      ? STRINGS.REVIEW_CTA
      : STRINGS.BROWSE_ARTICLES;

  return (
    <ThemedButton
      fullWidth
      accessibilityLabel={title}
      title={title}
      variant={hasDueWords ? 'filled' : 'outlined'}
      onPress={hasDueWords ? handleStartReview : handleBrowseArticles}
    />
  );
}

const styles = StyleSheet.create({
  room: { minHeight: LAYOUT.BUTTON.HEIGHT.MEDIUM },
});
