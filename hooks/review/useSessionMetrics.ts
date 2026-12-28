import { useCallback, useRef, useState } from 'react';

import { RECALLED_CONFIDENCE } from '@/constants/fsrs';
import type { RootId } from '@/types/branded.types';
import type { SessionMetrics, WordConfidence } from '@/types/review.types';

function createSessionMetrics(startTime: number): SessionMetrics {
  return {
    wordsReviewed: 0,
    wordsKnown: 0,
    wordsUnknown: 0,
    averageStabilityIncrease: 0,
    longestStreak: 0,
    currentStreak: 0,
    masteredWords: 0,
    strengthenedWords: 0,
    firstAttemptKnown: 0,
    firstAttemptUnknown: 0,
    startTime,
  };
}

/**
 * Hook to manage practice session metrics tracking
 * Handles all session statistics including streaks, accuracy, and stability improvements
 *
 * @example
 * const { metrics, updateMetrics } = useSessionMetrics();
 * updateMetrics('known', { rootId, oldStability: 4.5, newStability: 6.2 });
 * console.log(metrics.wordsKnown, metrics.currentStreak);
 */
export const useSessionMetrics = () => {
  // Capture session start once via lazy state init so the ref initializer is pure.
  const [sessionStart] = useState(() => Date.now());
  const metricsRef = useRef<SessionMetrics>(createSessionMetrics(sessionStart));

  // Track unique words reviewed in this session
  const starts = useRef(new Map<RootId, { horizon?: number; mastered: boolean }>());
  const mastered = useRef(new Set<RootId>());
  const strengthened = useRef(new Set<RootId>());
  // Stability samples are per grade, while wordsReviewed is intentionally per
  // unique word. A separate denominator keeps repeats from corrupting the
  // running average.
  const stabilitySampleCountRef = useRef(0);

  /**
   * Update metrics based on user confidence response
   * @param confidence - User's confidence level for the word
   * @param wordData - Optional word data containing rootId and stability values
   */
  const updateMetrics = useCallback(
    (
      confidence: WordConfidence,
      wordData?: {
        rootId: RootId;
        oldStability?: number;
        newStability?: number;
        wasMastered?: boolean;
        isMastered?: boolean;
      },
    ) => {
      const metrics = metricsRef.current;
      // "Knew it" and "Guessed" both count as a recall (Guessed is a Hard PASS);
      // only "Forgot" is a miss. Keeps recall / streak / mastery consistent with
      // what FSRS scores and with the drill (which re-asks only on Forgot).
      const recalled = RECALLED_CONFIDENCE.has(confidence);

      // Track unique words reviewed (count each word only once per session).
      // Without a rootId every grade counts as a word's first — the session
      // always passes one; the fallback is for callers that cannot.
      const rootId = wordData?.rootId;
      const isFirstGrade = rootId === undefined || !starts.current.has(rootId);
      if (isFirstGrade) {
        if (rootId !== undefined)
          starts.current.set(rootId, {
            horizon: wordData?.oldStability,
            mastered: wordData?.wasMastered === true,
          });
        metrics.wordsReviewed++;
        // First-attempt-per-word recall signal for adaptive pacing. Recorded
        // only on a word's first grade this session, so in-session re-asks
        // (spacing / drilling) don't inflate the rate.
        if (recalled) {
          metrics.firstAttemptKnown++;
        } else {
          metrics.firstAttemptUnknown++;
        }
      }

      // Track response types and streaks
      if (recalled) {
        metrics.wordsKnown++;
        metrics.currentStreak++;
        metrics.longestStreak = Math.max(metrics.longestStreak, metrics.currentStreak);
      } else {
        metrics.wordsUnknown++;
        metrics.currentStreak = 0; // Reset streak on Forgot
      }

      const oldStability = wordData?.oldStability;
      const newStability = wordData?.newStability;

      // Compare the latest result to the first observation, even across a drill.
      if (rootId !== undefined) {
        const start = starts.current.get(rootId);
        if (recalled && !start?.mastered && wordData?.isMastered) mastered.current.add(rootId);
        else mastered.current.delete(rootId);
        if (
          start?.horizon !== undefined &&
          newStability !== undefined &&
          newStability > start.horizon
        )
          strengthened.current.add(rootId);
        else strengthened.current.delete(rootId);
        metrics.masteredWords = mastered.current.size;
        metrics.strengthenedWords = strengthened.current.size;
      }

      // Calculate actual stability increase (for all confidence levels)
      if (oldStability !== undefined && newStability !== undefined) {
        const stabilityIncrease = newStability - oldStability;
        const sampleCount = stabilitySampleCountRef.current;
        const totalIncrease = metrics.averageStabilityIncrease * sampleCount + stabilityIncrease;
        stabilitySampleCountRef.current = sampleCount + 1;
        metrics.averageStabilityIncrease = totalIncrease / stabilitySampleCountRef.current;
      }
    },
    [],
  );

  // metricsRef is mutated imperatively in updateMetrics so consumers read the
  // latest values when their own state changes trigger re-render.
  // eslint-disable-next-line react-hooks/refs
  return {
    // eslint-disable-next-line react-hooks/refs
    metrics: metricsRef.current,
    updateMetrics,
  };
};
