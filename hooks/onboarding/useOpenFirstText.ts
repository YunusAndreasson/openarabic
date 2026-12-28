import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { useTutorialContext } from '@/components/providers';
import { OnboardingStep } from '@/constants/onboarding';
import { TutorialId } from '@/constants/tutorials';
import type { OnboardingChecklistState } from '@/hooks/onboarding/useOnboardingChecklist';
import { useOpenStarterArticle } from '@/hooks/onboarding/useOpenStarterArticle';
import { metaEvents } from '@/services/metaEvents';
import type { Article } from '@/types/articles.types';

/**
 * A new learner's first visit to Explore opens the easiest text, once. It stands
 * where four slides used to describe reading, saving and reviewing: the reader
 * shows the first, and leads to the other two.
 *
 * Someone who read as a guest before making the account has had their first text,
 * so nothing opens for them.
 */
export function useOpenFirstText(
  articles: Article[],
  { isEligible, isSettled, items }: OnboardingChecklistState,
): void {
  // Android keeps hidden tabs running: without this the text opened over
  // Account, Practice or a reader already on screen.
  const isFocused = useIsFocused();
  const { shouldShowTutorial, completeTutorial } = useTutorialContext();
  const openStarterArticle = useOpenStarterArticle(articles, 'first_run');

  const isDue =
    isFocused &&
    isEligible &&
    isSettled &&
    articles.length > 0 &&
    shouldShowTutorial(TutorialId.WELCOME_INTRO);

  const start = useEffectEvent(() => {
    completeTutorial(TutorialId.WELCOME_INTRO);
    metaEvents.logTutorialComplete();
    const hasRead = items.some(item => item.step === OnboardingStep.READ_TEXT && item.done);
    if (!hasRead) openStarterArticle();
  });

  useEffect(() => {
    if (isDue) start();
  }, [isDue]);
}
