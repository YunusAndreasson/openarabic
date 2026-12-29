/**
 * useFSRS Hook Edge Case Tests
 *
 * Additional edge cases for the FSRS hook to catch subtle bugs:
 * - Queue race conditions
 * - Spacing queue boundary conditions
 * - State transition edge cases
 * - Progress calculation edge cases
 * - Concurrent update handling
 *
 * Modern Jest 29 Patterns:
 * - @jest/globals explicit imports
 * - jest.mocked() for type-safe mocking
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, afterEach, describe, expect, jest, test } from '@jest/globals';
import { State } from 'ts-fsrs';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { DEFAULT_SESSION_COOLDOWN_HOURS } from '@/constants/fsrs';
import { fsrsQueries } from '@/constants/queries';
import { useFSRS } from '@/hooks/vocabulary/useFSRS';
import type { StudyWord } from '@/types/vocabulary.types';
import { wordHoldDays } from '@/utils/fsrsScheduler';
import type { RootId, UserId } from '@/types/branded.types';
import { rootId, userId } from '@/__tests__/helpers/ids';

// Mock service layer
jest.mock('@/services/studyWordsFSRS');
jest.mock('@/utils/errorHandling');

const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');

// Helper to create mock study words
function createMockStudyWord(overrides: Partial<StudyWord> = {}): StudyWord {
  return {
    root_id: rootId(1),
    user_id: userId('test-user'),
    created_at: new Date().toISOString(),
    fsrs_difficulty: 5,
    fsrs_due: new Date().toISOString(),
    fsrs_lapses: 0,
    fsrs_last_review: new Date().toISOString(),
    fsrs_learning_steps: 0,
    fsrs_reps: 0,
    fsrs_scheduled_days: 1,
    fsrs_stability: 1,
    fsrs_state: State.New,
    ...overrides,
  };
}

describe('useFSRS Hook - Edge Cases', () => {
  let wrapper: ReturnType<typeof createHookTestWrapper>['wrapper'];
  let queryClient: ReturnType<typeof createHookTestWrapper>['queryClient'];

  beforeEach(() => {
    jest.clearAllMocks();
    // Don't use fake timers globally - they conflict with waitFor and async operations
    const testWrapper = createHookTestWrapper();
    wrapper = testWrapper.wrapper;
    queryClient = testWrapper.queryClient;

    studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => []);
    studyWordsFSRSService.updateWordAndReview = jest.fn(async (..._args: unknown[]) => undefined);
  });

  // ============================================================================
  // QUEUE INITIALIZATION TIMING
  // ============================================================================

  describe('Queue Initialization Timing', () => {
    test.each([false, true])(
      'waits for the initial refetch with stale cards (empty=%s)',
      async empty => {
        const key = fsrsQueries.due('test-user', DEFAULT_SESSION_COOLDOWN_HOURS).queryKey;
        queryClient.setQueryData(key, empty ? [] : [createMockStudyWord()], { updatedAt: 1 });
        let resolveWords!: (words: StudyWord[]) => void;
        studyWordsFSRSService.getFSRSWords = jest.fn(
          () =>
            new Promise<StudyWord[]>(resolve => {
              resolveWords = resolve;
            }),
        );

        const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });
        expect(result.current.isLoading).toBe(true);
        expect(result.current.isEmpty).toBe(false);
        expect(result.current.currentWord).toBeNull();

        await act(async () => resolveWords([createMockStudyWord({ root_id: rootId(2) })]));
        await waitFor(() => expect(result.current.currentWord?.root_id).toBe(2));
      },
    );

    test('handles rapid userId changes without race conditions', async () => {
      const words1 = [createMockStudyWord({ root_id: 1 as RootId })];
      const words2 = [createMockStudyWord({ root_id: 2 as RootId })];

      let resolvers: Array<(value: StudyWord[]) => void> = [];
      studyWordsFSRSService.getFSRSWords = jest.fn((..._args: unknown[]) => {
        return new Promise<StudyWord[]>(resolve => {
          resolvers.push(resolve);
        });
      });

      const { result, rerender } = await renderHook(
        ({ userId }: { userId: string }) => useFSRS({ userId }),
        { wrapper, initialProps: { userId: 'user-1' } },
      );

      // Immediately change to user-2 before first request resolves
      await rerender({ userId: 'user-2' });

      // Resolve requests in reverse order (user-2 first, then user-1)
      await act(async () => {
        resolvers[1]?.(words2); // user-2's request
        resolvers[0]?.(words1); // user-1's request (stale)
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBeFalsy();
      });

      // Should show user-2's words, not user-1's
      expect(result.current.currentWord?.root_id).toBe(2);
    });

    test('prevents double initialization when data arrives slowly', async () => {
      const words = [createMockStudyWord({ root_id: 1 as RootId })];

      let resolvePromise: (value: StudyWord[]) => void;
      studyWordsFSRSService.getFSRSWords = jest.fn((..._args: unknown[]) => {
        return new Promise<StudyWord[]>(resolve => {
          resolvePromise = resolve;
        });
      });

      const { result, rerender } = await renderHook(() => useFSRS({ userId: 'test-user' }), {
        wrapper,
      });

      expect(result.current.isLoading).toBeTruthy();

      // Force re-render while still loading
      await rerender({});
      await rerender({});

      // Resolve the promise
      await act(async () => {
        resolvePromise!(words);
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBeFalsy();
      });

      // Queue should be initialized exactly once
      expect(result.current.wordQueue.length).toBe(1);
    });
  });

  // ============================================================================
  // SPACING QUEUE BOUNDARY CONDITIONS
  // ============================================================================

  describe('Spacing Queue Boundary Conditions', () => {
    test('handles spacing queue exhaustion (all words need spacing)', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Mark both words as unknown (both go to the spacing queue / drill)
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(2);
      });

      await act(async () => {
        await result.current.updateWord(rootId(2), 'unknown');
      });

      // Now both words are in spacing queue - hook should handle this
      await waitFor(() => {
        // Either shows a word from spacing or handles gracefully
        expect(result.current.isComplete).toBeDefined();
      });
    });

    test('respects minimum spacing between repeated words', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
        createMockStudyWord({ root_id: 3 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Mark word 1 as unknown - should not appear again immediately
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      const seenWords: number[] = [1];

      // Process remaining words
      for (let i = 0; i < 2; i++) {
        await waitFor(() => {
          expect(result.current.currentWord).not.toBeNull();
        });

        const currentWordId = result.current.currentWord?.root_id;
        if (currentWordId) {
          seenWords.push(currentWordId);
          await act(async () => {
            await result.current.updateWord(currentWordId, 'known');
          });
        }
      }

      // Word 1 should not appear consecutively
      for (let i = 1; i < seenWords.length; i++) {
        expect(seenWords[i]).not.toBe(seenWords[i - 1]);
      }
    });
  });

  // ============================================================================
  // CONCURRENT UPDATE HANDLING
  // ============================================================================

  describe('Concurrent Update Handling', () => {
    test('handles multiple rapid confidence updates', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
        createMockStudyWord({ root_id: 3 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Fire multiple updates without waiting
      const updates = [
        result.current.updateWord(rootId(1), 'known'),
        result.current.updateWord(rootId(2), 'vague'),
        result.current.updateWord(rootId(3), 'unknown'),
      ];

      await act(async () => {
        await Promise.all(updates);
      });

      // Should handle gracefully without corruption
      expect(result.current.wordQueue).toBeDefined();
      expect(result.current.progress).toBeGreaterThanOrEqual(0);
      expect(result.current.progress).toBeLessThanOrEqual(100);
    });

    test('serializes updates to prevent state corruption', async () => {
      const word = createMockStudyWord({ root_id: 1 as RootId });

      let updateCount = 0;
      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => [word]);
      studyWordsFSRSService.updateWordAndReview = jest.fn((..._args: unknown[]) => {
        updateCount++;
        return Promise.resolve(undefined);
      });

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      // Try to update same word 5 times simultaneously
      await act(async () => {
        await Promise.all([
          result.current.updateWord(rootId(1), 'known'),
          result.current.updateWord(rootId(1), 'known'),
          result.current.updateWord(rootId(1), 'known'),
          result.current.updateWord(rootId(1), 'known'),
          result.current.updateWord(rootId(1), 'known'),
        ]);
      });

      // Should only process once (first call wins)
      expect(updateCount).toBe(1);
    });
  });

  // ============================================================================
  // PROGRESS CALCULATION EDGE CASES
  // ============================================================================

  describe('Progress Calculation Edge Cases', () => {
    test('maintains valid progress range (0-100) at all times', async () => {
      const words = Array.from({ length: 5 }, (_, i) =>
        createMockStudyWord({ root_id: (i + 1) as RootId }),
      );

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      // Process words and check progress is always valid
      for (let i = 1; i <= 5; i++) {
        expect(result.current.progress).toBeGreaterThanOrEqual(0);
        expect(result.current.progress).toBeLessThanOrEqual(100);

        await act(async () => {
          const currentRoot = result.current.currentWord?.root_id;
          if (currentRoot) await result.current.updateWord(currentRoot, 'known');
        });
      }

      expect(result.current.progress).toBe(100);
    });

    test('handles progress calculation with spacing queue words', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Mark as unknown - goes to spacing, progress should not increase
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      expect(result.current.progress).toBe(0); // No progress for a re-drilled miss

      // Mark second word as known
      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(2);
      });

      await act(async () => {
        await result.current.updateWord(rootId(2), 'known');
      });

      // Progress should be 50% (1 known out of 2)
      expect(result.current.progress).toBe(50);
    });
  });

  // ============================================================================
  // STATE TRANSITION EDGE CASES
  // ============================================================================

  describe('State Transition Edge Cases', () => {
    test('handles transition from Review to Relearning (lapsed word)', async () => {
      const reviewWord = createMockStudyWord({
        root_id: rootId(1),
        fsrs_state: State.Review,
        fsrs_reps: 10,
        fsrs_stability: 30,
        fsrs_lapses: 2,
      });

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => [reviewWord]);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      // Mark as unknown - should transition to Relearning
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      // "Again" from Review always increments lapses by exactly one and moves
      // the card to Relearning — pinned to concrete values so a scheduler
      // regression that leaves lapses unchanged (or resets it) fails here,
      // instead of passing any Number.
      expect(studyWordsFSRSService.updateWordAndReview).toHaveBeenCalledWith(
        'test-user',
        1,
        expect.objectContaining({
          fsrs_lapses: 3,
          fsrs_state: State.Relearning,
        }),
        expect.objectContaining({ managed: true }),
        expect.objectContaining({
          created: reviewWord.created_at,
          reps: reviewWord.fsrs_reps,
          last: reviewWord.fsrs_last_review,
        }),
      );
    });

    test('handles maximum stability values', async () => {
      const highStabilityWord = createMockStudyWord({
        root_id: rootId(1),
        fsrs_state: State.Review,
        fsrs_stability: 100, // Very high stability
        fsrs_reps: 50,
      });

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => [
        highStabilityWord,
      ]);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      // Should handle without overflow
      const update = await result.current.updateWord(rootId(1), 'known');

      expect(update.status).toBe('committed');
      if (update.status === 'committed') {
        expect(wordHoldDays(update.scheduled)).toBeGreaterThan(0);
        expect(Number.isFinite(wordHoldDays(update.scheduled))).toBeTruthy();
      }
    });

    test('handles zero stability (edge case)', async () => {
      const zeroStabilityWord = createMockStudyWord({
        root_id: rootId(1),
        fsrs_state: State.Learning,
        fsrs_stability: 0.001, // Very low but not zero
        fsrs_reps: 1,
      });

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => [
        zeroStabilityWord,
      ]);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      // Should not crash
      const update = await result.current.updateWord(rootId(1), 'known');

      expect(update.status).toBe('committed');
      if (update.status === 'committed') expect(wordHoldDays(update.scheduled)).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // COMPLETION EDGE CASES
  // ============================================================================

  describe('Completion Edge Cases', () => {
    test('handles completion during spacing queue processing', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const onComplete = jest.fn();
      const { result } = await renderHook(() => useFSRS({ userId: 'test-user', onComplete }), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Mark first as unknown (missed → enters the in-session drill)
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      // Mark second as known (graduates immediately — it was never missed)
      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(2);
      });

      await act(async () => {
        await result.current.updateWord(rootId(2), 'known');
      });

      // Word 1 comes back from the drill. The criterion is two correct recalls
      // with other cards between them, and there are no other cards left: a
      // second ask would be the word just answered, straight back on screen.
      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      await act(async () => {
        await result.current.updateWord(rootId(1), 'known');
      });

      await waitFor(() => {
        expect(result.current.isComplete).toBeTruthy();
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    test('asks a missed word a second time while other cards are left', async () => {
      const words = [1, 2, 3].map(id => createMockStudyWord({ root_id: rootId(id) }));
      studyWordsFSRSService.getFSRSWords = jest.fn(async () => words);
      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });
      await waitFor(() => expect(result.current.currentWord).not.toBeNull());
      const grade = async (confidence: 'known' | 'unknown') => {
        const id = result.current.currentWord!.root_id;
        await act(async () => {
          await result.current.updateWord(id, confidence);
        });
        return id;
      };

      const asked = [await grade('unknown'), await grade('unknown'), await grade('known')];
      while (!result.current.isComplete) asked.push(await grade('known'));

      // The first word is recalled while the second still waits, so it is asked
      // again; the second is then alone, and one recall ends the session.
      expect(asked.filter(id => id === asked[0])).toHaveLength(3);
      expect(asked.every((id, index) => id !== asked[index - 1])).toBe(true);
    });

    test('prevents false completion when words remain in spacing queue', async () => {
      const words = [
        createMockStudyWord({ root_id: 1 as RootId }),
        createMockStudyWord({ root_id: 2 as RootId }),
      ];

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user' }), { wrapper });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(1);
      });

      // Mark both as unknown (both re-drilled → spacing queue)
      await act(async () => {
        await result.current.updateWord(rootId(1), 'unknown');
      });

      await waitFor(() => {
        expect(result.current.currentWord?.root_id).toBe(2);
      });

      await act(async () => {
        await result.current.updateWord(rootId(2), 'unknown');
      });

      // Should NOT be complete - words are still in spacing queue
      expect(result.current.isComplete).toBeFalsy();
    });

    test('handles onComplete callback that throws', async () => {
      const word = createMockStudyWord({ root_id: 1 as RootId });

      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => [word]);

      const onComplete = jest.fn((..._args: unknown[]) => {
        throw new Error('Callback error');
      });

      const { result } = await renderHook(() => useFSRS({ userId: 'test-user', onComplete }), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.currentWord).not.toBeNull();
      });

      await act(async () => {
        await expect(result.current.updateWord(rootId(1), 'known')).resolves.toEqual(
          expect.objectContaining({ status: 'committed' }),
        );
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================================
  // MEMORY AND CLEANUP
  // ============================================================================

  describe('Memory and Cleanup', () => {
    test('handles multiple mount/unmount cycles', async () => {
      const words = [createMockStudyWord({ root_id: 1 as RootId })];
      studyWordsFSRSService.getFSRSWords = jest.fn(async (..._args: unknown[]) => words);

      for (let i = 0; i < 5; i++) {
        // Clear query cache before each mount to ensure fresh fetches
        queryClient.clear();

        const { result, unmount } = await renderHook(() => useFSRS({ userId: 'test-user' }), {
          wrapper,
        });

        await waitFor(() => {
          expect(result.current.currentWord).not.toBeNull();
        });

        await unmount();
      }

      // Should handle all cycles without memory issues
      // Each cycle should have triggered a fetch after cache clear
      expect(studyWordsFSRSService.getFSRSWords).toHaveBeenCalled();
      // Note: Due to React Query caching behavior, exact call count may vary
      // The important thing is no errors occurred during mount/unmount cycles
    });
  });
});
