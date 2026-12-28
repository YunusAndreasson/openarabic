/**
 * Hook Tests - useReviewCompletion
 *
 * Modern Jest 29 Patterns:
 * - @jest/globals explicit imports
 * - jest.mocked() for type-safe mocking
 * - renderHook from @testing-library/react-native
 */

import { describe, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

// Mock dependencies BEFORE imports
jest.mock('@/constants/queries', () => ({
  fsrsQueries: {
    lastCompletedAtKey: jest.fn((userId: string) => ['last-completed', userId]),
    invalidateAll: jest.fn(),
  },
  studyStreakQueries: {
    invalidateAll: jest.fn(),
  },
}));

jest.mock('@/services/analytics', () => ({
  analytics: {
    track: jest.fn(),
  },
}));

jest.mock('@/services/installAttribution', () => ({
  trackActivated: jest.fn(),
}));

jest.mock('@/services/metaEvents', () => ({
  metaEvents: {
    logPracticeSessionComplete: jest.fn(),
  },
}));

jest.mock('@/utils/notificationPromptStorage', () => ({
  recordSessionCompleted: jest.fn(),
}));

jest.mock('@/utils/recallSignalStorage', () => ({
  appendSession: jest.fn(),
}));

jest.mock('@/utils/studyDayLedger', () => ({
  recordStudyDay: jest.fn(),
}));

jest.mock('@/services/notificationService', () => ({
  ensurePermissions: jest.fn(async (..._args: unknown[]) => true),
}));

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

import { useReviewCompletion } from '@/hooks/review/useReviewCompletion';
import type { SessionMetrics } from '@/types/review.types';
import { analytics } from '@/services/analytics';
import { trackActivated } from '@/services/installAttribution';
import { metaEvents } from '@/services/metaEvents';
import { recordSessionCompleted } from '@/utils/notificationPromptStorage';
import { appendSession } from '@/utils/recallSignalStorage';
import { recordStudyDay } from '@/utils/studyDayLedger';
import { fsrsQueries, studyStreakQueries } from '@/constants/queries';

describe('useReviewCompletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  const mockSessionMetrics: SessionMetrics = {
    wordsReviewed: 10,
    wordsKnown: 8,
    wordsUnknown: 2,
    masteredWords: 2,
    averageStabilityIncrease: 1.5,
    longestStreak: 5,
    startTime: Date.now() - 60000,
    currentStreak: 5,
    firstAttemptKnown: 8,
    firstAttemptUnknown: 2,
  };

  describe('Lifecycle', () => {
    test('should not crash with undefined metrics', async () => {
      await expect(renderHook(() => useReviewCompletion())).resolves.not.toThrow();
    });

    test('does nothing for a zero-word session', async () => {
      await renderHook(() =>
        useReviewCompletion({
          ...mockSessionMetrics,
          wordsReviewed: 0,
          wordsKnown: 0,
          wordsUnknown: 0,
          firstAttemptKnown: 0,
          firstAttemptUnknown: 0,
        }),
      );

      expect(fsrsQueries.invalidateAll).not.toHaveBeenCalled();
      expect(studyStreakQueries.invalidateAll).not.toHaveBeenCalled();
      expect(analytics.track).not.toHaveBeenCalled();
      expect(appendSession).not.toHaveBeenCalled();
      expect(recordStudyDay).not.toHaveBeenCalled();
      expect(recordSessionCompleted).not.toHaveBeenCalled();
      expect(metaEvents.logPracticeSessionComplete).not.toHaveBeenCalled();
      expect(trackActivated).not.toHaveBeenCalled();
    });

    test('records every completion effect for a real session', async () => {
      await renderHook(() => useReviewCompletion(mockSessionMetrics));

      await act(async () => {
        await jest.runAllTimersAsync();
      });

      expect(analytics.track).toHaveBeenCalledTimes(1);
      expect(appendSession).toHaveBeenCalledWith(8, 2);
      expect(recordStudyDay).toHaveBeenCalledTimes(1);
      expect(recordSessionCompleted).toHaveBeenCalledTimes(1);
      expect(metaEvents.logPracticeSessionComplete).toHaveBeenCalledWith(10);
      // Once per install is the service's to enforce; every completion offers it.
      expect(trackActivated).toHaveBeenCalledTimes(1);
    });

    // Activated is the activation moment of an ad-measured install, and must not
    // sit behind the ad SDK that has thrown out of this callback before.
    test('Activated still goes out when the Meta SDK throws', async () => {
      jest.mocked(metaEvents.logPracticeSessionComplete).mockImplementation(() => {
        throw new Error('The SDK has not been initialized');
      });
      await renderHook(() => useReviewCompletion(mockSessionMetrics));

      await act(async () => {
        await jest.runAllTimersAsync();
      });

      expect(trackActivated).toHaveBeenCalledTimes(1);
    });

    // The caches belong to useReview's finalizeSession, which refreshes them
    // once per session after the writes settle. Refreshing them here too ran
    // every refresh twice on a natural finish, the first racing the last write.
    test('leaves the query caches to the session finalize', async () => {
      await renderHook(() => useReviewCompletion(mockSessionMetrics));

      await act(async () => {
        await jest.runAllTimersAsync();
      });

      expect(fsrsQueries.invalidateAll).not.toHaveBeenCalled();
      expect(studyStreakQueries.invalidateAll).not.toHaveBeenCalled();
      expect(fsrsQueries.lastCompletedAtKey).not.toHaveBeenCalled();
    });
  });
});
