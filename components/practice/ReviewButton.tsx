import { router } from 'expo-router';
import type { JSX } from 'react';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { PRACTICE_DUE_WORDS_LIMIT } from '@/constants/queries';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth';
import { useDueWordsCount, useHasStudyWords } from '@/hooks/vocabulary/useFSRSQueries';

/**
 * The Practice tab's one action: it starts a review session.
 *
 * It stands directly under the due count, which says what Start will start. In
 * the header it was the brightest thing on the screen and the furthest from the
 * number it acts on. Once caught up there is nothing to start, so the way to
 * more words is offered without the fill.
 */
export function ReviewButton(): JSX.Element | null {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const hasStudyWords = useHasStudyWords(userId);
  const dueWordsCount = useDueWordsCount({ userId, limit: PRACTICE_DUE_WORDS_LIMIT });

  // No words saved yet — the screen is showing its empty state, which carries
  // its own call to action. A second one beside it would compete with it.
  if (!hasStudyWords) {
    return null;
  }

  const hasDueWords = dueWordsCount > 0;
  const title = hasDueWords ? STRINGS.REVIEW_CTA : STRINGS.BROWSE_ARTICLES;

  return (
    <ThemedButton
      fullWidth
      accessibilityLabel={title}
      title={title}
      variant={hasDueWords ? 'filled' : 'outlined'}
      onPress={() =>
        hasDueWords ? router.push(ROUTE_PATHS.REVIEW) : router.navigate(ROUTE_PATHS.EXPLORE_TAB)
      }
    />
  );
}
