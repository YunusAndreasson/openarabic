/**
 * useMemoryInsights Hook Tests
 *
 * Tests the forgetting-curve numbers behind the practice hero and the
 * due-words sheet.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 */

import { renderHook } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { useMemoryInsights, useRecallableMemory } from '@/hooks/vocabulary/useMemoryInsights';
import type { StudyWord } from '@/types/vocabulary.types';
import { rootId } from '@/__tests__/helpers/ids';
import { calculateRetrievabilityForecast } from '@/utils/fsrsUtils';

jest.mock('@/constants/chartConstants', () => ({
  DAYS_7: 7,
}));

jest.mock('@/utils/fsrsUtils', () => ({
  calculateRetrievabilityForecast: jest.fn(),
}));

describe('useMemoryInsights', () => {
  beforeEach(() => {
    jest.mocked(calculateRetrievabilityForecast).mockImplementation((words, days) => {
      if (words.length === 0) return [];
      // `wordCount` is part of RetrievabilityForecast and the hook reads it as
      // the population the score speaks for — omitting it made every mocked
      // forecast look like it had measured nothing.
      const measured = words.filter(w => (w.fsrs_reps ?? 0) > 0).length;
      return Array.from({ length: days ?? 0 }, (_, i) => ({
        date: new Date(Date.now() + i * 24 * 60 * 60 * 1000),
        averageRetrievability: 80 - i * 5, // Declining
        criticalWords: i,
        wordCount: measured,
      }));
    });
  });

  describe('Empty State', () => {
    test('returns default insights for empty word list', async () => {
      const { result } = await renderHook(() => useMemoryInsights([]));

      expect(result.current).toEqual({
        criticalWords: 0,
        criticalWordsInWeek: 0,
      });
    });
  });

  describe('With Study Words', () => {
    test('words saved but never reviewed are not recallable', async () => {
      const words = [createTestWord({ fsrs_state: 0, fsrs_reps: 0 })];

      const { result } = await renderHook(() => useRecallableMemory(words, Date.now()));

      expect(result.current.recallableWords).toBe(0);
    });
  });

  describe('Insights Calculation', () => {
    test('recallableWords is the average un-averaged, never more than the population', async () => {
      const words = [
        createTestWord({ root_id: rootId(1), fsrs_state: 2, fsrs_stability: 5, fsrs_reps: 3 }),
        createTestWord({ root_id: rootId(2), fsrs_state: 2, fsrs_stability: 40, fsrs_reps: 4 }),
      ];

      const { result } = await renderHook(() => useRecallableMemory(words, Date.now()));

      // The mocked forecast averages 80% over both words.
      expect(result.current).toEqual({ recallableWords: 2 });
    });

    test('provides critical words count', async () => {
      const words = [createTestWord({ fsrs_state: 2, fsrs_stability: 5 })];

      const { result } = await renderHook(() => useMemoryInsights(words));

      expect(typeof result.current.criticalWords).toBe('number');
      expect(result.current.criticalWords).toBeGreaterThanOrEqual(0);
    });

    test('criticalWordsInWeek is never negative', async () => {
      const words = [createTestWord({ fsrs_state: 2, fsrs_stability: 5, fsrs_reps: 3 })];

      const { result } = await renderHook(() => useMemoryInsights(words));

      expect(result.current.criticalWordsInWeek).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Memoization', () => {
    test('returns consistent data for same input', async () => {
      const words = [createTestWord({ fsrs_state: 2, fsrs_stability: 5 })];

      const { result, rerender } = await renderHook(() => useMemoryInsights(words));

      const firstData = result.current;

      await rerender(undefined);

      // Same input, same object identity — nothing downstream re-renders.
      expect(result.current).toBe(firstData);
    });
  });

  describe('Practice hero snapshot', () => {
    test('requests only the current forecast bucket', async () => {
      const words = [createTestWord({ fsrs_state: 2, fsrs_stability: 5, fsrs_reps: 3 })];
      const now = Date.UTC(2026, 9, 2, 12);
      const { result } = await renderHook(() => useRecallableMemory(words, now));

      expect(result.current).toEqual({ recallableWords: 1 });
      expect(jest.mocked(calculateRetrievabilityForecast)).toHaveBeenCalledWith(
        words,
        1,
        new Date(now),
      );
    });

    test('recomputes for a new instant even when the word list is unchanged', async () => {
      // The list keeps its identity across identical refetches, so the
      // instant has to be what moves the snapshot on (overnight, on resume).
      const words = [createTestWord({ fsrs_state: 2, fsrs_stability: 5, fsrs_reps: 3 })];
      const { rerender } = await renderHook(
        ({ now }: { now: number }) => useRecallableMemory(words, now),
        { initialProps: { now: Date.UTC(2026, 9, 2, 12) } },
      );
      jest.mocked(calculateRetrievabilityForecast).mockClear();

      await rerender({ now: Date.UTC(2026, 9, 3, 8) });

      expect(jest.mocked(calculateRetrievabilityForecast)).toHaveBeenCalledWith(
        words,
        1,
        new Date(Date.UTC(2026, 9, 3, 8)),
      );
    });
  });
});
