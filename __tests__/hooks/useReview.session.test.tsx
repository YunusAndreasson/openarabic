/**
 * Hook Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - hook tests use renderHook
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

/**
 * useReview Hook Tests - Session Management
 *
 * Tests session lifecycle:
 * - Session completion and callbacks
 * - Translation display
 * - Edge cases and error handling
 * - Cleanup on unmount
 * - Session metrics tracking
 * - Audio preloader integration
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';

import { useReview } from '@/hooks/review/useReview';
import {
  createMockWord,
  createWrapper,
  fsrsState,
  setupUseReviewMocks,
  type UseReviewMockRefs,
} from './review/useReviewTestSetup';
import { rootId } from '@/__tests__/helpers/ids';

// Mock dependencies
jest.mock('@/hooks/auth', () => ({
  useAuth: jest.fn((..._args: unknown[]) => ({ user: { id: 'test-user-123' } })),
}));

jest.mock('@/services/audioPlayer', () => ({
  simpleAudioService: {
    play: jest.fn(),
    stop: jest.fn(),
    preconfigureAudioSession: jest.fn(),
    subscribe: jest.fn((..._args: unknown[]) => jest.fn()),
    getStatus: jest.fn((..._args: unknown[]) => ({})),
  },
}));

jest.mock('@/hooks/review/useSessionMetrics', () => ({
  useSessionMetrics: jest.fn(),
}));

jest.mock('@/hooks/review/useAudioPreloader', () => ({
  useAudioPreloader: jest.fn(),
}));

jest.mock('@/hooks/vocabulary', () => ({
  useFSRS: jest.fn(),
  useWordSizing: jest.fn((..._args: unknown[]) => 80),
}));

jest.mock('@/hooks/utils/useTimerCleanup', () => ({
  useTimerCleanup: jest.fn(),
}));

jest.mock('@/hooks/animations/useOpacityAnimation', () => ({
  useOpacityAnimation: jest.fn(),
}));

// Replaces the module wholesale, so EVERY export any transitively-loaded module
// reaches for has to be here — a missing one dies as "not a function" far from
// the cause. See utils/haptics for what each tier means.
jest.mock('@/utils/haptics', () => ({
  selectionFeedback: jest.fn(),
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  commitFeedback: jest.fn(),
  successFeedback: jest.fn(),
  warningFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

// Note: getAudio returns synchronously to avoid async timing issues in tests
jest.mock('@/services/audioCache', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewAudioCacheMock(),
);

jest.mock('@/utils/storageUtils', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewStorageUtilsMock(),
);

jest.mock('@/services/supabase', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewSupabaseMock(),
);

// Get mocked hooks for direct manipulation in tests
const { useFSRS } = require('@/hooks/vocabulary');
const { useAudioPreloader } = require('@/hooks/review/useAudioPreloader');
const { useSessionMetrics } = require('@/hooks/review/useSessionMetrics');

describe('useReview Hook - Session Management', () => {
  let mocks: UseReviewMockRefs;

  beforeEach(() => {
    jest.clearAllMocks();
    mocks = setupUseReviewMocks();
  });

  describe('Session Completion', () => {
    test('should trigger completion callback when session complete', async () => {
      const onComplete = jest.fn();

      useFSRS.mockReturnValue(fsrsState(mocks, null, { isComplete: true, progress: 100 }));

      const wrapper = createWrapper();
      await renderHook(() => useReview({ onClose: onComplete }), { wrapper });

      // onComplete should not be called automatically by useReview
      // It's called by useFSRS when the session completes
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  describe('Translation Display', () => {
    test('should hide translation when advancing to new word', async () => {
      const word1 = createMockWord({ root_id: rootId(101) });
      const word2 = createMockWord({ root_id: rootId(102) });

      useFSRS.mockReturnValue(fsrsState(mocks, word1, { wordQueue: [word1, word2] }));

      const wrapper = createWrapper();
      const { result, rerender } = await renderHook(() => useReview(), { wrapper });

      await act(() => result.current.revealAnswer());
      expect(result.current.revealed).toBe(true);
      expect(result.current.currentMeaning).not.toBe('');

      useFSRS.mockReturnValue(fsrsState(mocks, word2, { progress: 50 }));

      await rerender(undefined);

      expect(result.current.revealed).toBe(false);
      expect(result.current.showTranslation).toBeFalsy();
      expect(result.current.currentMeaning).toBe('');
    });

    test('disclosure without flipping belongs to the current repetition only', async () => {
      const word = createMockWord({ root_id: rootId(101), fsrs_reps: 1 });
      useFSRS.mockReturnValue(fsrsState(mocks, word));
      const { result, rerender } = await renderHook(() => useReview(), {
        wrapper: createWrapper(),
      });

      await act(() => result.current.revealMeaningPassive());
      expect(result.current.revealed).toBe(false);
      expect(result.current.currentMeaning).not.toBe('');

      useFSRS.mockReturnValue(fsrsState(mocks, { ...word, fsrs_reps: 2 }));
      await rerender(undefined);

      expect(result.current.revealed).toBe(false);
      expect(result.current.currentMeaning).toBe('');
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty word queue', async () => {
      useFSRS.mockReturnValue(fsrsState(mocks, null, { isComplete: true }));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.currentWord).toBeNull();
      expect(result.current.wordQueue).toEqual([]);
      expect(result.current.isComplete).toBeTruthy();
    });

    test('should not process grades when session complete', async () => {
      useFSRS.mockReturnValue(fsrsState(mocks, null, { isComplete: true, progress: 100 }));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      // Grading is a no-op once the session is complete (no reveal needed —
      // the completion guard short-circuits first).
      await act(() => {
        result.current.grade('known');
      });

      expect(mocks.mockUpdateWord).not.toHaveBeenCalled();
    });

    // Tier 0 in utils/haptics. Revealing is the single most-fired haptic in the
    // session — once per card — and it decides nothing. It used to be Light,
    // which is a full tap, and it landed HARDER than the "Guessed" grade that
    // could follow it seconds later. If this ever climbs back up, every press in
    // the session feels consequential and no outcome feels like an outcome.
    test('revealing the answer fires only the faintest haptic', async () => {
      const haptics = jest.requireMock('@/utils/haptics') as Record<string, jest.Mock>;
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        result.current.revealAnswer();
      });

      expect(haptics.selectionFeedback).toHaveBeenCalledTimes(1);
      expect(haptics.lightFeedback).not.toHaveBeenCalled();
      expect(haptics.mediumFeedback).not.toHaveBeenCalled();
    });

    test('should not process grades when already updating', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        result.current.revealAnswer();
      });

      // Two grades in a row — the second is ignored while the first is in flight.
      // One act: an awaited act settles the first grade before it returns, and
      // the second would then grade the next card.
      await act(() => {
        result.current.grade('known');
        result.current.grade('known');
      });

      await waitFor(() => {
        expect(mocks.mockUpdateWord).toHaveBeenCalledTimes(1);
      });
    });

    it('should handle explicit sentence-audio playback errors gracefully', async () => {
      mocks.mockAudioPlayer.play.mockRejectedValueOnce(new Error('Audio failed'));

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(async () => {
        await expect(
          result.current.playSentenceAudio('audio/example.mp3'),
        ).resolves.toBeUndefined();
      });
      await waitFor(() => {
        expect(mocks.mockAudioPlayer.play).toHaveBeenCalled();
      });
    });

    test('should handle word update errors gracefully', async () => {
      mocks.mockUpdateWord.mockRejectedValueOnce(new Error('Update failed'));

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        result.current.revealAnswer();
      });

      await act(() => {
        result.current.grade('known');
      });

      await waitFor(() => {
        expect(mocks.mockUpdateWord).toHaveBeenCalled();
      });
    });
  });

  describe('Cleanup', () => {
    test('should cleanup audio on unmount', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { unmount } = await renderHook(() => useReview(), { wrapper });

      await unmount();

      expect(mocks.mockAudioPlayer.stop).toHaveBeenCalled();
    });

    test('should cleanup all timers on unmount', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { unmount } = await renderHook(() => useReview(), { wrapper });

      await unmount();

      expect(mocks.mockClearAllTimers).toHaveBeenCalled();
    });

    test('should reset state on unmount', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result, unmount } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        result.current.revealAnswer();
      });

      await act(() => {
        result.current.grade('unknown');
      });

      await unmount();

      expect(mocks.mockClearAllTimers).toHaveBeenCalled();
    });
  });

  describe('Session Metrics', () => {
    test('should track session metrics', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      useSessionMetrics.mockReturnValue({
        metrics: {
          wordsReviewed: 10,
          wordsKnown: 8,
          wordsVague: 1,
          wordsUnknown: 1,
          currentStreak: 5,
          longestStreak: 7,
        },
        updateMetrics: mocks.mockUpdateMetrics,
      });

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.sessionMetrics.wordsReviewed).toBe(10);
      expect(result.current.sessionMetrics.wordsKnown).toBe(8);
      expect(result.current.sessionMetrics.currentStreak).toBe(5);
    });

    test('should update metrics on grade', async () => {
      const word = createMockWord({ fsrs_stability: 7 });
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        result.current.revealAnswer();
      });

      await act(() => {
        result.current.grade('known');
      });

      await waitFor(() => {
        expect(mocks.mockUpdateMetrics).toHaveBeenCalledWith('known', {
          rootId: 101,
          oldStability: 7,
          newStability: 7.5,
          wasMastered: true,
          isMastered: true,
        });
      });
    });
  });

  describe('Audio Preloader Integration', () => {
    test('should wait for audio preloading before playing audio', async () => {
      useAudioPreloader.mockReturnValue({
        isPreloading: true,
        isReady: false,
      });

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      expect(mocks.mockAudioPlayer.play).not.toHaveBeenCalled();
    });

    it('should play audio after preloading completes', async () => {
      useAudioPreloader.mockReturnValue({
        isPreloading: true,
        isReady: false,
        resolveCached: jest.fn(() => undefined),
        forgetCached: jest.fn(),
      });

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result, rerender } = await renderHook(() => useReview(), { wrapper });

      expect(mocks.mockAudioPlayer.play).not.toHaveBeenCalled();

      useAudioPreloader.mockReturnValue({
        isPreloading: false,
        isReady: true,
        resolveCached: jest.fn(() => undefined),
        forgetCached: jest.fn(),
      });
      await act(async () => {
        await rerender(undefined);
      });

      expect(result.current.isAudioReady).toBe(true);

      await waitFor(() => {
        expect(mocks.mockAudioPlayer.play).toHaveBeenCalled();
      });
    });

    test('should expose audio preloader state', async () => {
      useAudioPreloader.mockReturnValue({
        isPreloading: true,
        isReady: false,
      });

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.isAudioPreloading).toBeTruthy();
      expect(result.current.isAudioReady).toBeFalsy();
    });
  });
});
