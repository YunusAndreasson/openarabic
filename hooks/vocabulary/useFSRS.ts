import { randomUUID } from 'expo-crypto';
import { formatPreviewInterval } from '@/utils/review/formatPreviewInterval';
import { firstLoadError } from '@/utils/firstLoadError';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  CONFIDENCE_TO_RATING,
  DEFAULT_SESSION_COOLDOWN_HOURS,
  MISS_CONFIDENCE,
  REVIEW_REFILL_LOW_WATER,
  REVIEW_SESSION_CHUNK_SIZE,
} from '@/constants/fsrs';
import { fsrsQueries, gated } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import type { RootId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import type {
  FSRSUpdateResult,
  FSRSWordUpdate,
  UseFSRSOptions,
  UseFSRSResult,
} from '@/types/fsrs.types';
import type { IntervalLabels, WordConfidence } from '@/types/review.types';
import type { StudyWord } from '@/types/vocabulary.types';
import { handleError } from '@/utils/errorHandling';
import { gradeWord, previewWordDueDates, wordHoldDays } from '@/utils/fsrsScheduler';
import {
  calculateWordPriority,
  createSpacingState,
  getNextWordWithSpacing as getNextFromSpacingQueue,
  partitionSessionChunk,
  updateSpacingCounters as updateSpacingState,
  type SpacingState,
} from '@/utils/fsrsSpacing';
import { fsrsGradeMutation } from '@/utils/mutationDefaults';
import { PriorityQueue } from '@/utils/priorityQueue';
import { decideDrill, type DrillProgress } from '@/utils/review/drillPolicy';
import { getSessionProgress } from '@/utils/review/sessionProgress';

// Consolidated counters and tracking data
interface FSRSCounters {
  totalWords: number;
  /**
   * Words that have LEFT the session (graduated to criterion or hit the drill
   * cap). Drives progress/completion — a first correct recall of a still-drilling
   * word must NOT finish it, so this is distinct from a raw "known" count.
   */
  finishedWords: number;
}

/** Session-lifecycle latches for the queue. Local: nothing outside this hook
 *  reads them, and the shared alias it used to extend re-declared these same
 *  three fields, so the pair were one interface wearing two names. */
interface FSRSStateTracking {
  completionTriggered: boolean;
  isProcessingUpdate: boolean;
  queueInitialized: boolean;
}

// Terse interval labels ("10m"/"4d"): each unit, and how many of it make the next.
export function useFSRS({
  userId,
  rootId,
  onComplete,
  sessionCooldownHours: _sessionCooldownHours = DEFAULT_SESSION_COOLDOWN_HOURS,
}: UseFSRSOptions): UseFSRSResult {
  const [wordQueue, setWordQueue] = useState<StudyWord[]>([]);
  const [currentWord, setCurrentWord] = useState<StudyWord | null>(null);
  const [enrichmentBatches, setEnrichmentBatches] = useState<StudyWord[][]>([]);
  const [allSessionWords, setAllSessionWords] = useState<StudyWord[]>([]);
  const [progress, setProgress] = useState<number>(0);
  const [isEmpty, setIsEmpty] = useState<boolean>(false);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  // Bumped by resetQueue so the init effect re-runs even when the due data's
  // identity hasn't changed (React Query structural sharing).
  const [sessionEpoch, setSessionEpoch] = useState<number>(0);

  // Consolidated counters in a single ref
  const countersRef = useRef<FSRSCounters>({
    totalWords: 0,
    finishedWords: 0,
  });

  // Priority queue for efficient reordering — the session's WORKING SET, not
  // the session. It holds REVIEW_SESSION_CHUNK_SIZE words at a time and is
  // refilled from backlogRef as it drains.
  const queueRef = useRef<PriorityQueue<StudyWord>>(new PriorityQueue<StudyWord>());

  // Due words captured at session start that have not yet entered the heap, in
  // priority order. The session is finished when this, the heap and the spacing
  // buffer are all empty — never before.
  //
  // Captured ONCE, at init. Words that fall due while the session is running are
  // deliberately not added: a session that grew as you worked through it would
  // have no defined end, and the learner agreed to review what was due when they
  // started. They are picked up by the next session.
  const backlogRef = useRef({ words: [] as StudyWord[], offset: 0 });

  // Spacing queue to enforce minimum spacing between repeats
  const spacingQueueRef = useRef<SpacingState>(createSpacingState());

  // Per-word in-session drill progress (successive relearning to criterion).
  const drillRef = useRef<Map<RootId, DrillProgress>>(new Map());

  // FSRS writes still in flight. updateWord persists OFF the critical path (see
  // there), so the only thing that must wait for them is a read of the server's
  // view — flushPendingWrites is how callers do that.
  const pendingWritesRef = useRef<Set<Promise<unknown>>>(new Set());

  // Enhanced state tracking
  const stateTrackingRef = useRef<FSRSStateTracking>({
    isProcessingUpdate: false,
    completionTriggered: false,
    queueInitialized: false,
  });

  const queryClient = useQueryClient();

  // Persists a single grade. Routed through useMutation (rather than calling
  // the service directly) so this write — the whole point of a review session
  // — inherits the app's mutation defaults (app/_layout.tsx): retry on
  // transient failures, and networkMode 'online' pausing the write instead of
  // dropping it when the device is offline, then auto-firing it the moment
  // onlineManager sees the connection return. Still fire-and-forget: the
  // caller below chains .catch()/.finally() on mutateAsync exactly as it did
  // on the raw service call, so the card advance is never held up by it.
  // The options are the registered default itself (utils/mutationDefaults.ts),
  // so a grade resumed after a restart runs exactly this mutationFn and scope.
  const gradeMutation = useMutation(fsrsGradeMutation);

  // The factory owns the due queryFn (conditional cooldown included) — the key
  // encodes the cooldown, so this never collides with differently-parameterized
  // due consumers. Only the skipToken guard for a missing userId is added here.
  const dueQuery = useQuery({
    ...gated(id => fsrsQueries.due(id, _sessionCooldownHours, undefined, rootId), userId),
    ...(rootId && { staleTime: 0, gcTime: 0 }),
    refetchOnMount: rootId ? 'always' : true,
  });

  const awaitingRecoveryQueue = !!rootId && (!dueQuery.isFetchedAfterMount || dueQuery.isError);
  const dueWords = awaitingRecoveryQueue ? undefined : dueQuery.data;
  // The queue freezes on its first result. Don't freeze a stale list (even an
  // empty one) while its mount refetch is running. A paused offline read can
  // still use the cached cards, and later refetches never interrupt a session.
  const refreshingOnEntry =
    allSessionWords.length === 0 &&
    !isEmpty &&
    !dueQuery.isFetchedAfterMount &&
    dueQuery.isFetching;
  const isLoading =
    dueQuery.isLoading || refreshingOnEntry || (awaitingRecoveryQueue && dueQuery.isFetching);

  // Helper function to get next available word with proper spacing
  const getNextWordWithSpacing = useCallback((): StudyWord | null => {
    return getNextFromSpacingQueue(queueRef.current, spacingQueueRef.current);
  }, []);

  // Helper function to update spacing counters
  const updateSpacingCounters = useCallback((processedWordId: number) => {
    updateSpacingState(spacingQueueRef.current, processedWordId);
  }, []);

  /**
   * Move the next chunk of the backlog into the working heap.
   *
   * Called twice per advance: speculatively once the heap runs low (so audio for
   * the incoming words is downloading well before they are shown), and as a last
   * resort when no next card could be produced at all. Both callers want the
   * same thing and the second is the one that guarantees correctness, so the
   * low-water call is an optimisation that can safely do nothing.
   *
   * Returns whether anything was added.
   */
  const refillWorkingSet = useCallback((): boolean => {
    const backlog = backlogRef.current;
    if (backlog.offset >= backlog.words.length) return false;

    // The backlog was put in priority order when the session started, so the
    // next chunk is simply its head. Re-partitioning here scored and sorted
    // every remaining word on each refill — a forgetting-curve evaluation per
    // word, on the path between a grade and the next card.
    const nowMs = Date.now();
    // Advance a cursor instead of copying the entire remaining backlog per refill.
    const chunk = backlog.words.slice(backlog.offset, backlog.offset + REVIEW_SESSION_CHUNK_SIZE);
    backlog.offset += chunk.length;

    chunk.forEach(word => {
      queueRef.current.push(word, calculateWordPriority(word, nowMs));
    });

    if (chunk.length > 0) {
      // A batch is append-only for the lifetime of the session. The live heap
      // immediately starts shrinking and reordering after this point, so it
      // cannot be the identity of a once-per-chunk enrichment query.
      setEnrichmentBatches(batches => [...batches, chunk]);
    }

    return chunk.length > 0;
  }, []);

  // Initialize the session queue from due words exactly once per session.
  useEffect(() => {
    if (isLoading || !dueWords) return;

    const effectiveDueWords: StudyWord[] = Array.isArray(dueWords) ? dueWords : [];

    // A completed session must NOT be restarted by a background refetch: the
    // post-completion refetch would otherwise re-init the queue underneath the
    // completion screen. An explicit resetQueue() re-arms initialization.
    if (stateTrackingRef.current.completionTriggered) {
      return;
    }

    // Freeze the live session: once initialized, new dueWords from background
    // refetches (reconnect, invalidation) NEVER re-init and wipe the session.
    // Re-initialization happens only via resetQueue, which clears
    // queueInitialized and bumps sessionEpoch so this effect re-runs even when
    // the due data's identity is unchanged.
    if (stateTrackingRef.current.queueInitialized) {
      return;
    }

    stateTrackingRef.current.queueInitialized = true;

    // Initialize queue synchronously (no setTimeout wrapper)
    if (effectiveDueWords.length > 0) {
      const nowMs = Date.now(); // Single timestamp for entire batch

      // The chunk is a working set, not a session cap. The heap holds the
      // top-priority slice and `rest` waits its turn; the session runs until
      // every one of them is done. Keeping the heap small is what the chunk is
      // for — the spacing and drill machinery reasons over what is IN the heap,
      // and handing it a 300-word backlog at once makes "space repeats at least
      // MIN_WORD_SPACING apart" a much weaker constraint than it should be.
      const { chunk: sessionWords, rest } = partitionSessionChunk(
        effectiveDueWords,
        REVIEW_SESSION_CHUNK_SIZE,
        nowMs,
      );
      backlogRef.current = { words: rest, offset: 0 };

      // The whole backlog, not the chunk: this is the denominator of the
      // progress bar and the definition of "everything is done" in the rescue
      // path below. When it counted only the chunk, the bar reached 100% and the
      // session declared itself complete with words still waiting.
      countersRef.current.totalWords = effectiveDueWords.length;
      countersRef.current.finishedWords = 0;

      // Reset spacing + drill state for the new session
      spacingQueueRef.current = createSpacingState();
      drillRef.current = new Map();

      // Set all state in a predictable order. setState is intentional here —
      // queue initialization is gated by the one-shot queueInitialized flag so
      // it only fires on genuine (re-armed) session starts, not on every render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProgress(0);
      setIsEmpty(false);
      setIsComplete(false);
      setEnrichmentBatches([sessionWords]);
      setAllSessionWords(effectiveDueWords);
      stateTrackingRef.current.completionTriggered = false;
      stateTrackingRef.current.isProcessingUpdate = false;

      queueRef.current = new PriorityQueue<StudyWord>();

      // Prioritize words by due date and FSRS metrics using heapify
      const priorities = sessionWords.map(w => calculateWordPriority(w, nowMs));
      queueRef.current.heapify(sessionWords, priorities);
      const ordered = queueRef.current.toArray();
      setWordQueue(ordered);

      const first = getNextWordWithSpacing();

      if (first) {
        // We have available words, start session
        setCurrentWord(first);
      } else {
        setIsComplete(true);
        if (onComplete && !stateTrackingRef.current.completionTriggered) {
          stateTrackingRef.current.completionTriggered = true;
          try {
            onComplete();
          } catch (error) {
            void handleError(error, { showToast: false });
          }
        }
      }
    } else {
      // An empty due query is not a completed study session. Keep it distinct
      // so the route can return to Practice without success UI or completion
      // accounting.
      setCurrentWord(null);
      setWordQueue([]);
      setEnrichmentBatches([]);
      setAllSessionWords([]);
      setProgress(0);
      setIsEmpty(true);
      setIsComplete(false);
      backlogRef.current = { words: [], offset: 0 };
    }
  }, [dueWords, isLoading, onComplete, getNextWordWithSpacing, sessionEpoch]);

  const updateWord = useCallback(
    async (rootId: RootId, confidence: WordConfidence): Promise<FSRSUpdateResult> => {
      if (!userId || !currentWord) {
        return { status: 'rejected', reason: 'unavailable' };
      }

      if (rootId !== currentWord.root_id) {
        void handleError(new Error('Review grade root does not match the current card'), {
          toastMessage: STRINGS.REVIEW_GRADE_FAILED,
          toastType: ToastType.ERROR,
          analyticsEventName: 'FSRS_Grade_Root_Mismatch',
          analyticsProperties: { requestedRootId: rootId, currentRootId: currentWord.root_id },
        });
        return { status: 'rejected', reason: 'mismatched-root' };
      }

      if (isComplete || stateTrackingRef.current.completionTriggered) {
        return { status: 'rejected', reason: 'unavailable' };
      }

      if (stateTrackingRef.current.isProcessingUpdate) {
        return { status: 'rejected', reason: 'busy' };
      }

      // A current card can only be graded as part of an initialized session.
      // Guard this invariant before the transition mutates counters or queues,
      // so every rejected result leaves the learner on the exact same card.
      if (!stateTrackingRef.current.queueInitialized) {
        return { status: 'rejected', reason: 'unavailable' };
      }

      stateTrackingRef.current.isProcessingUpdate = true;

      try {
        // Calculate the scheduler result before touching counters or queues. If
        // the stored card is invalid, rejecting here leaves the session exactly
        // where it was and lets the learner retry or close safely.
        let wordUpdateData: FSRSWordUpdate;
        try {
          wordUpdateData = gradeWord(currentWord, CONFIDENCE_TO_RATING[confidence], new Date());
        } catch (error) {
          void handleError(error, {
            toastMessage: STRINGS.REVIEW_GRADE_FAILED,
            toastType: ToastType.ERROR,
            analyticsEventName: 'FSRS_Algorithm_Error',
            analyticsProperties: {
              rootId: currentWord.root_id,
              confidence,
            },
          });
          return { status: 'rejected', reason: 'scheduler-error' };
        }

        // In-session drilling decision (successive relearning to criterion).
        // Replaces the old flat-spacing requeue: a missed word is re-asked at an
        // expanding lag until recalled correctly twice, capped at DRILL_MAX_REASKS.
        // Only an outright "Forgot" (unknown) re-drills — "Guessed" (vague→Hard) is
        // a PASS and graduates like "Knew it", penalized only at the FSRS interval scale.
        const attempt =
          currentWord.review_revision !== undefined || currentWord.pendingAttempt
            ? { id: randomUUID(), grade: confidence, previous: currentWord.pendingAttempt }
            : undefined;
        const scheduled: StudyWord = {
          ...currentWord,
          ...wordUpdateData,
          review_revision: undefined,
          pendingAttempt: attempt?.id,
        };
        const missed = MISS_CONFIDENCE.has(confidence);
        const priorDrill = drillRef.current.get(rootId) ?? null;
        const decision = decideDrill(priorDrill, missed);

        // Age the spacing buffer BEFORE this word joins it. Decrementing after
        // the push took one card off its own lag in the same grade that set it,
        // so it fell due while still inside the recent window.
        updateSpacingCounters(rootId);

        // The second correct recall only counts after other cards. With none
        // left it would be the word just answered, straight back on the screen,
        // as if "Knew it" had not registered.
        const { words, offset } = backlogRef.current;
        const cardsBetween =
          queueRef.current.size() > 0 ||
          offset < words.length ||
          spacingQueueRef.current.spacedWords.length > 0;

        if (decision.requeue && (missed || cardsBetween)) {
          // Re-ask within this session. The FSRS-advanced copy continues from the
          // new (Relearning/Review) state; `decision.lag` is counted down by
          // the spacing counters and the word is served the card it reaches 0.
          spacingQueueRef.current.spacedWords.push({
            word: scheduled,
            remainingSpacing: decision.lag,
          });
          drillRef.current.set(rootId, decision.next ?? { correctStreak: 0, reasks: 0 });
        } else {
          // Word leaves the session: graduated to criterion OR hit the re-ask cap
          // (the latter departs with its FSRS Relearning state for next session).
          drillRef.current.delete(rootId);
          countersRef.current.finishedWords += 1;
        }

        // Top the working set up BEFORE choosing the next card, so the incoming
        // words can compete for this pick and — more importantly — so their audio
        // starts downloading while there are still cards in hand to cover it.
        if (queueRef.current.size() <= REVIEW_REFILL_LOW_WATER) {
          refillWorkingSet();
        }

        // Select the next word optimistically
        let nextItem = getNextWordWithSpacing();
        // Safety: never immediately return the same word again
        // If the next item matches the just-processed root, keep popping
        // until we find a different word or the queue is exhausted.
        let guardIterations = 0;
        while (nextItem?.root_id === rootId && guardIterations < 5) {
          nextItem = getNextWordWithSpacing();
          guardIterations += 1;
        }

        // Only FINISHED words move the bar — see `getSessionProgress`, which owns
        // both that rule and the choice of denominator.
        const newProgress = getSessionProgress(
          countersRef.current.finishedWords,
          countersRef.current.totalWords,
        );
        setProgress(newProgress);

        // FIXED: Ensure forward progress when only spaced words remain (avoid deadlock)
        // If there's no next item, try to move any ready or nearly-ready spaced words back to the queue.
        if (!nextItem) {
          // First, move any fully ready spaced words
          const readySpacedWords = spacingQueueRef.current.spacedWords.filter(
            item => item.remainingSpacing <= 0,
          );

          if (readySpacedWords.length > 0) {
            const batchNowMs = Date.now(); // Single timestamp for batch
            readySpacedWords.forEach(item => {
              const priority = calculateWordPriority(item.word, batchNowMs);
              queueRef.current.push(item.word, priority);
            });

            spacingQueueRef.current.spacedWords = spacingQueueRef.current.spacedWords.filter(
              item => item.remainingSpacing > 0,
            );

            nextItem = getNextWordWithSpacing();
          }

          // Then refill from the backlog. Together with the low-water top-up
          // above, this is what makes the session drain everything the learner
          // started with instead of stopping at the first chunk and calling it
          // "Session complete".
          //
          // Its position matters twice. It runs AFTER the ready-spaced flush,
          // because a word whose spacing has elapsed has waited its turn and
          // should come back before an unseen one. It runs BEFORE the forced
          // release below, which breaks the spacing rule to escape a deadlock —
          // and there is no deadlock to escape while unseen words are still
          // waiting. That ordering also fixes a live bug: with a backlog present,
          // a drilled word could be force-repeated a card or two after its miss.
          if (!nextItem && refillWorkingSet()) {
            nextItem = getNextWordWithSpacing();
          }

          // If still none, but the session isn't fully known yet, requeue the smallest spacing candidate
          if (!nextItem) {
            const { finishedWords, totalWords } = countersRef.current;
            const allFinished = totalWords > 0 && finishedWords >= totalWords;

            if (!allFinished && spacingQueueRef.current.spacedWords.length > 0) {
              const candidate = spacingQueueRef.current.spacedWords.reduce<
                (typeof spacingQueueRef.current.spacedWords)[number] | undefined
              >(
                (min, curr) => (!min || curr.remainingSpacing < min.remainingSpacing ? curr : min),
                undefined,
              );

              if (candidate) {
                // FORCE OVERRIDE: allow immediate repeat of the smallest-spacing candidate
                // Remove from spaced list and from recent guard to avoid skip
                spacingQueueRef.current.spacedWords = spacingQueueRef.current.spacedWords.filter(
                  w => w.word.root_id !== candidate.word.root_id,
                );
                spacingQueueRef.current.recentWords.delete(candidate.word.root_id);
                spacingQueueRef.current.recentWordsQueue =
                  spacingQueueRef.current.recentWordsQueue.filter(
                    id => id !== candidate.word.root_id,
                  );
                nextItem = candidate.word;
              }
            }

            // If we still have no next item, complete immediately. Reachable only
            // once the heap, the spacing buffer AND the backlog are all empty —
            // which is now the only thing "Session complete" is allowed to mean.
            if (!nextItem && !stateTrackingRef.current.completionTriggered) {
              stateTrackingRef.current.completionTriggered = true;
              setIsComplete(true);
              if (onComplete) {
                try {
                  onComplete();
                } catch (error) {
                  void handleError(error, { showToast: false });
                }
              }
            }
          }
        }

        setCurrentWord(nextItem || null);
        // Read the heap AFTER the rescue and refill above, both of which push into
        // it. Snapshotting before them published a queue that was missing the
        // words just added — and useAudioPreloader watches this array to decide
        // what to cache, so a stale snapshot silently left a refilled chunk with
        // no audio.
        setWordQueue(queueRef.current.toArray());

        // ALWAYS persist word updates to the database — but OFF the critical path.
        // The next card is already committed to state above, so awaiting the write
        // here bought nothing and cost everything: useReview.processFeedback awaits
        // this function before calling fadeIn() and clearing isUpdating, so the
        // card sat at opacity 0 with grading disabled for the whole round trip
        // (measured ~0.8s on a fast connection, scaling 1:1 with RTT — seconds on
        // mobile data). Firing it in the background makes the advance local-only.
        //
        // A failure still surfaces its toast; the session just isn't held hostage
        // to the response. Registered in pendingWritesRef so flushPendingWrites
        // can order a post-session refetch behind it.
        const write = gradeMutation
          .mutateAsync({
            userId,
            rootId,
            update: wordUpdateData,
            expected: {
              attempt,
              revision: currentWord.review_revision,
              created: currentWord.created_at,
              reps: currentWord.fsrs_reps,
              last: currentWord.fsrs_last_review,
            },
          })
          .then(() => true)
          .catch((error: unknown) => {
            // handleError normalises via toError — never JSON.stringify a thrown
            // value into the message, that is how a whole payload ends up as a
            // Sentry issue title.
            // The next card is already up, so there is nothing here to try again.
            void handleError(error, {
              toastMessage: STRINGS.REVIEW_ANSWER_UNSAVED,
              toastType: ToastType.IMPORTANT,
            });
            return false;
          })
          .finally(() => {
            pendingWritesRef.current.delete(write);
          });
        pendingWritesRef.current.add(write);

        return {
          status: 'committed',
          horizonDays: wordHoldDays(scheduled),
          scheduled,
          confirmed: write,
        };
      } catch (error) {
        void handleError(error, {
          toastMessage: STRINGS.REVIEW_GRADE_FAILED,
          toastType: ToastType.ERROR,
          analyticsEventName: 'FSRS_Grade_Transition_Error',
          analyticsProperties: { rootId, confidence },
        });
        return { status: 'rejected', reason: 'scheduler-error' };
      } finally {
        stateTrackingRef.current.isProcessingUpdate = false;
      }
    },
    [
      userId,
      currentWord,
      isComplete,
      onComplete,
      getNextWordWithSpacing,
      updateSpacingCounters,
      refillWorkingSet,
      gradeMutation,
    ],
  );

  /**
   * Per-grade interval preview for a card. Reuses the SAME scheduler as updateWord,
   * so the label IS the schedule the grade would produce: fuzz is seeded from the
   * card and its rep count, not drawn per call.
   * Keyed by WordConfidence so the grade bar can render a sub-label per button.
   */
  const previewIntervals = useCallback((word: StudyWord): IntervalLabels | null => {
    try {
      const now = new Date();
      const dues = previewWordDueDates(word, now);
      const labelFor = (confidence: WordConfidence): string =>
        formatPreviewInterval(dues[CONFIDENCE_TO_RATING[confidence]], now);

      // Written out rather than reduced into an accumulator so the compiler
      // checks the mapping is TOTAL: a fourth grade added to WordConfidence
      // fails here, instead of silently shipping a button with no interval.
      return {
        unknown: labelFor('unknown'),
        vague: labelFor('vague'),
        known: labelFor('known'),
      };
    } catch (error) {
      // Invalid scheduler data must not crash the review screen. The actual
      // grade path reports a learner-facing error if they try to commit it.
      void handleError(error, {
        showToast: false,
        analyticsEventName: 'FSRS_Interval_Preview_Error',
        analyticsProperties: { rootId: word.root_id },
      });
      return null;
    }
  }, []);

  const resetQueue = useCallback(() => {
    stateTrackingRef.current.queueInitialized = false;
    setWordQueue([]);
    setAllSessionWords([]);
    setCurrentWord(null);
    setEnrichmentBatches([]);
    setProgress(0);
    setIsEmpty(false);
    setIsComplete(false);
    // Force the init effect to re-run even when the due data hasn't changed
    // identity since the last refetch.
    setSessionEpoch(epoch => epoch + 1);
    stateTrackingRef.current.completionTriggered = false;
    stateTrackingRef.current.isProcessingUpdate = false;
    countersRef.current = {
      totalWords: 0,
      finishedWords: 0,
    };
    queueRef.current = new PriorityQueue<StudyWord>();
    spacingQueueRef.current = createSpacingState();
    drillRef.current = new Map();
    backlogRef.current = { words: [], offset: 0 };
  }, []);

  // Deliberately NO unmount cleanup that resets the queue. It would reset only
  // this instance's own refs and state, which die with it anyway — and React
  // runs unmount cleanups in declaration order, so it ran BEFORE the consumer's
  // (useReview's finalize, declared after this hook is called). That flipped
  // `queueInitialized` off first, so the grade the consumer commits on its way
  // out — a "Forgot" during the restudy hold, or any grade still on its fade
  // when Android back or the swipe-down closes the review — was rejected as
  // 'unavailable' and never written.

  /**
   * Settle every backgrounded FSRS write. Callers that are about to re-read the
   * server's view (invalidate → refetch) must await this, or the refetch can
   * overtake a write still in flight and repopulate the cache with pre-grade
   * data. Individual writes never reject (each carries its own catch).
   */
  const flushPendingWrites = useCallback(async () => {
    while (pendingWritesRef.current.size > 0) {
      await Promise.allSettled([...pendingWritesRef.current]);
    }
  }, []);

  // Cache invalidation only. This used to re-arm queue initialization as well
  // (queueInitialized = false, heap and backlog wiped), and its one caller is
  // the session's exit: when the due refetch landed before the screen had
  // finished dismissing, the init effect rebuilt a session underneath it — a
  // different first card and its prompt, or `isEmpty` and a second navigation
  // on top of the dismiss. Restarting a session is resetQueue's job.
  const invalidateQueries = useCallback(() => {
    if (!userId) return;
    void fsrsQueries.invalidateAll(queryClient, userId);
  }, [queryClient, userId]);

  return {
    currentWord,
    wordQueue,
    enrichmentBatches,
    sessionWords: allSessionWords,
    isLoading,
    loadError: allSessionWords.length
      ? undefined
      : firstLoadError(
          {
            data: dueWords,
            isPaused: dueQuery.isPaused,
            isError: dueQuery.isError,
            isFetching: dueQuery.isFetching,
          },
          STRINGS.FAILED_TO_LOAD_PRACTICE_DATA,
        ),
    retryLoad: () => void dueQuery.refetch(),
    isEmpty,
    isComplete,
    progress,
    updateWord,
    previewIntervals,
    invalidateQueries,
    resetQueue,
    flushPendingWrites,
  };
}
