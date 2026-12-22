import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';

import { useTutorialContext } from '@/components/providers';
import { useFSRSData } from '@/components/providers/FSRSDataProvider';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { ONBOARDING_CONFIG, OnboardingStep } from '@/constants/onboarding';
import { STRINGS } from '@/constants/strings';
import { TutorialId } from '@/constants/tutorials';
import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import type { Article } from '@/types/articles.types';
import { MILLISECONDS_PER_DAY } from '@/utils/dateTimeUtils';
import {
  getCachedOnboardingState,
  initializeOnboarding,
  loadOnboardingState,
  markChecklistCompleted,
  markChecklistShown,
  markOnboardingStep,
  setOnboardingStorageUser,
  subscribeOnboarding,
} from '@/utils/onboardingStorage';

export interface ChecklistItem {
  step: OnboardingStep;
  label: string;
  done: boolean;
}

/**
 * The learner's own "not now". It writes the same permanent suppression an
 * established account gets at first evaluation, so the card does not return
 * on the next launch — only Account → Reset tutorials brings it back.
 *
 * The card used to have no way out short of finishing all four steps, so a
 * learner who never wanted one of them (listening, say) kept it at the top of
 * the landing tab indefinitely.
 */
const dismissChecklist = () => {
  void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_SUPPRESSED, {
    reason: 'user_dismissed',
  });
  void initializeOnboarding({ dismissed: true });
};

/**
 * Drives the "Get started" checklist on Explore and gates the first-run text.
 *
 * Completion per item is `local flag || server signal` so progress survives
 * reinstalls: reading progress and study words are server-derived; listening
 * has no server record and is local-only.
 *
 * Eligibility is evaluated exactly once (when no `initializedAt` exists yet):
 * established users — account older than ESTABLISHED_ACCOUNT_AGE_DAYS, or with
 * both study words and reading history — are permanently suppressed and never
 * see the checklist or have a text opened for them. While queries are still loading or erroring,
 * nothing is written, so the decision is retried next launch and neither
 * surface shows to an unknown cohort.
 */
export function useOnboardingChecklist(articlesData: Article[]) {
  const { user } = useAuth();
  const { completeTutorial } = useTutorialContext();
  const { studyWords, isLoading: isFSRSLoading, error: fsrsError } = useFSRSData();

  const articleIds = useMemo(() => articlesData.map(a => a.id), [articlesData]);
  const progressQuery = useBulkReadingProgress(articleIds);
  const { data: progressMap } = progressQuery;
  // The query opens on an empty placeholder, which counts as success: `isLoading`
  // alone read it as "has never read anything".
  const isProgressLoading = progressQuery.isLoading || progressQuery.isPlaceholderData;

  const userId = user?.id ?? null;
  const state = useSyncExternalStore(subscribeOnboarding, () => getCachedOnboardingState(userId));

  useEffect(() => {
    setOnboardingStorageUser(user?.id ?? null);
    void loadOnboardingState();
  }, [user?.id]);

  // Kick the initial storage load (no-op once cached)

  // One-time eligibility evaluation
  const hasEvaluatedRef = useRef(false);
  useEffect(() => {
    hasEvaluatedRef.current = false;
  }, [user?.id]);

  useEffect(() => {
    if (hasEvaluatedRef.current) return;
    if (!state || state.initializedAt) return;
    if (!user?.id) return;
    // Wait for both signals to settle; on error skip this session (retried next launch)
    if (isFSRSLoading || isProgressLoading) return;
    if (fsrsError) return;
    // Progress signal only means something once the catalog has loaded
    if (articlesData.length === 0) return;

    hasEvaluatedRef.current = true;

    const hasWords = (studyWords?.length ?? 0) > 0;
    const hasReadingHistory = (progressMap?.size ?? 0) > 0;
    const accountAgeDays = user.created_at
      ? (Date.now() - new Date(user.created_at).getTime()) / MILLISECONDS_PER_DAY
      : null;
    const isOldAccount =
      accountAgeDays !== null && accountAgeDays > ONBOARDING_CONFIG.ESTABLISHED_ACCOUNT_AGE_DAYS;
    // Activity on an account minutes old is this person's own guest session,
    // carried into the account they just made — not an established learner.
    const hasEstablishedActivity =
      hasWords &&
      hasReadingHistory &&
      (accountAgeDays === null || accountAgeDays > ONBOARDING_CONFIG.FRESH_ACCOUNT_AGE_DAYS);
    const isEstablished = isOldAccount || hasEstablishedActivity;

    if (isEstablished) {
      void initializeOnboarding({ dismissed: true });
      completeTutorial(TutorialId.WELCOME_INTRO);
      void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_SUPPRESSED, {
        reason: isOldAccount ? 'account_age' : 'server_activity',
      });
    } else {
      void initializeOnboarding({ dismissed: false });
    }
  }, [
    state,
    user?.id,
    user?.created_at,
    isFSRSLoading,
    isProgressLoading,
    fsrsError,
    articlesData.length,
    studyWords,
    progressMap,
    completeTutorial,
  ]);

  const items: ChecklistItem[] = useMemo(() => {
    const readDone = Boolean(state?.readFirstText) || (progressMap?.size ?? 0) > 0;
    const saveDone = Boolean(state?.saveFirstWord) || (studyWords?.length ?? 0) > 0;
    const listenDone = Boolean(state?.listenToAudio);
    // `fsrs_reps > 0` is the only honest server test for "has been reviewed" —
    // createResetFSRSUpdate stamps fsrs_last_review at creation with reps 0, so
    // the timestamp reports every freshly saved word as already practised.
    const practiceDone =
      Boolean(state?.practiceFirstWord) || (studyWords?.some(w => (w.fsrs_reps ?? 0) > 0) ?? false);
    return [
      { step: OnboardingStep.READ_TEXT, label: STRINGS.CHECKLIST_READ, done: readDone },
      { step: OnboardingStep.SAVE_WORD, label: STRINGS.CHECKLIST_SAVE, done: saveDone },
      { step: OnboardingStep.LISTEN_AUDIO, label: STRINGS.CHECKLIST_LISTEN, done: listenDone },
      { step: OnboardingStep.PRACTICE_WORD, label: STRINGS.CHECKLIST_PRACTICE, done: practiceDone },
    ];
  }, [state, progressMap, studyWords]);

  const doneCount = items.filter(item => item.done).length;
  const allDone = doneCount === items.length;

  // The first-run text and the checklist share the eligibility decision
  const isEligible = Boolean(state?.initializedAt && !state.dismissed);
  const isOpen = isEligible && !state?.completedAt;
  const wasShown = Boolean(state?.checklistShown);
  // The first time, not before the saved words and the reading history are in: the
  // card opened on "1 of 4", then learned it was finished and took the page up with
  // it. From then on the steps done here are on record, and it opens at once.
  const isSettled = !isFSRSLoading && !isProgressLoading;
  const isChecklistVisible = isOpen && (wasShown || (isSettled && !allDone));

  useEffect(() => {
    if (isChecklistVisible) void markChecklistShown();
  }, [isChecklistVisible]);

  // Steps only the server knew of (another device, a reinstall) go on record here
  // too, or the next launch would open on a lower count and correct itself.
  useEffect(() => {
    if (!state || !isOpen || !isSettled) return;
    for (const { step, done } of items) if (done && !state[step]) void markOnboardingStep(step);
  }, [isOpen, isSettled, items, state]);

  // Shown once per session, reported by the card itself once it is on screen:
  // eligibility alone is not enough, since a finished list is never shown. Item
  // completions are tracked below while it is visible.
  const hasTrackedShownRef = useRef(false);
  // A callback, because the returned object is memoised on it.
  const trackShown = useCallback((shownDoneCount: number): void => {
    if (hasTrackedShownRef.current) return;
    hasTrackedShownRef.current = true;
    void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_SHOWN, {
      done_count: shownDoneCount,
    });
  }, []);

  // Partial, not total: `Object.fromEntries` genuinely cannot promise a key per
  // step, and asserting one meant `previous[step]` claimed `boolean` for a step
  // the list had not yet rendered.
  const previousDoneRef = useRef<Partial<Record<OnboardingStep, boolean>> | null>(null);
  useEffect(() => {
    if (!isChecklistVisible) return;
    const previous = previousDoneRef.current;
    for (const item of items) {
      if (previous && !previous[item.step] && item.done) {
        void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_ITEM_COMPLETED, {
          item: item.step,
          source: state?.[item.step] ? 'local' : 'server',
        });
      }
    }
    previousDoneRef.current = Object.fromEntries(items.map(item => [item.step, item.done]));
  }, [items, isChecklistVisible, state]);

  const finalizeCompletion = useCallback(() => {
    void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_COMPLETED);
    void markChecklistCompleted();
  }, []);

  useEffect(() => {
    // Finished before it was ever seen: put away without showing it.
    if (isOpen && !wasShown && isSettled && allDone) finalizeCompletion();
  }, [isOpen, wasShown, isSettled, allDone, finalizeCompletion]);

  // Stable identity so consumers can use the whole object as a memo dependency
  return useMemo(
    () => ({
      /** Eligibility resolved and not suppressed — a new learner */
      isEligible,
      /** The saved words and the reading history are in, so `items` can be believed */
      isSettled,
      /** The checklist card should render */
      isChecklistVisible,
      items,
      doneCount,
      allDone,
      /** Persist completion after the collapse animation (idempotent) */
      finalizeCompletion,
      /** Hide the checklist for good, at the learner's request */
      dismiss: dismissChecklist,
      /** The card is on screen: Onboarding Checklist Shown, once per session */
      trackShown,
    }),
    [
      isEligible,
      isSettled,
      isChecklistVisible,
      items,
      doneCount,
      allDone,
      finalizeCompletion,
      trackShown,
    ],
  );
}

export type OnboardingChecklistState = ReturnType<typeof useOnboardingChecklist>;
