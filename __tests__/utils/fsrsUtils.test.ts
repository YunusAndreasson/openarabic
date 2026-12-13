/**
 * FSRS Utils Tests
 *
 * Tests FSRS (Free Spaced Repetition Scheduler) utility functions.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - these are synchronous tests
 * - Note: No jest.mocked() needed - no mocks used
 */

import { describe, expect, test } from '@jest/globals';

import { LEGACY_NULL_TIMESTAMP, createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import type { StudyWord } from '@/types/vocabulary.types';
import { calculateRetrievability, calculateRetrievabilityForecast } from '@/utils/fsrsUtils';

// Helper to create study words for this test.
//
// Fixtures that set `fsrs_reps` must also set `fsrs_state`: the forecast gates
// on `hasBeenPractised` (state !== New && reps > 0), which is the app-wide rule,
// and ts-fsrs never leaves a graded card in state New. A fixture with reps 3 and
// state 0 is not a word that can exist.
const createStudyWord = (overrides: Partial<StudyWord> = {}): StudyWord =>
  createTestWord(overrides);

describe('fsrsUtils', () => {
  describe('calculateRetrievability', () => {
    test('should calculate retrievability correctly', () => {
      const word = createStudyWord({
        fsrs_stability: 10,
        fsrs_last_review: '2024-01-01T00:00:00Z',
      });
      const targetDate = new Date('2024-01-02T00:00:00Z'); // 1 day later
      const lastReviewDate = new Date('2024-01-01T00:00:00Z');

      const result = calculateRetrievability(word, targetDate, lastReviewDate);

      // FSRS forgetting curve: S=10, t=1 => R ≈ 0.986
      expect(result).toBeCloseTo(0.985682, 3);
    });

    test('should return 0 for words without review history', () => {
      const word = createStudyWord({
        fsrs_last_review: LEGACY_NULL_TIMESTAMP,
        fsrs_stability: 10,
      });
      const targetDate = new Date();

      const result = calculateRetrievability(word, targetDate);
      expect(result).toBe(0);
    });

    test('should return 0 for words with zero stability', () => {
      const word = createStudyWord({
        fsrs_stability: 0,
        fsrs_last_review: '2024-01-01T00:00:00Z',
      });
      const targetDate = new Date('2024-01-02T00:00:00Z');

      const result = calculateRetrievability(word, targetDate);
      expect(result).toBe(0);
    });
  });

  describe('calculateRetrievabilityForecast', () => {
    test('summary samples match the first and last daily forecasts', () => {
      const now = new Date('2026-03-26T14:00:00Z');
      const words = [
        createStudyWord({
          fsrs_state: 2,
          fsrs_reps: 3,
          fsrs_stability: 2,
          fsrs_last_review: '2026-03-25T10:00:00Z',
        }),
      ];
      const daily = calculateRetrievabilityForecast(words, 7, now);
      expect(calculateRetrievabilityForecast(words, 7, now, 'endpoints')).toEqual([
        daily[0],
        daily[6],
      ]);
      expect(calculateRetrievabilityForecast(words, 1, now, 'endpoints')).toEqual([daily[0]]);
    });

    test('should calculate forecast for reviewed words', () => {
      const now = new Date().toISOString();
      const words = [
        createStudyWord({
          fsrs_state: 2,
          fsrs_stability: 10,
          fsrs_last_review: now,
          fsrs_reps: 3,
        }),
        createStudyWord({
          fsrs_state: 2,
          fsrs_stability: 5,
          fsrs_last_review: now,
          fsrs_reps: 2,
        }),
      ];

      const result = calculateRetrievabilityForecast(words, 3);

      expect(result).toHaveLength(3);
      expect(result[0].wordCount).toBe(2);
      expect(result[0].averageRetrievability).toBeGreaterThan(0);
    });

    test('should filter out unreviewed words', () => {
      const words = [
        createStudyWord({
          fsrs_last_review: LEGACY_NULL_TIMESTAMP,
          fsrs_reps: 0,
        }),
        createStudyWord({
          fsrs_state: 2,
          fsrs_last_review: new Date().toISOString(),
          fsrs_reps: 3,
        }),
      ];

      const result = calculateRetrievabilityForecast(words, 1);

      expect(result[0].wordCount).toBe(1);
    });
  });

  describe('calculateRetrievabilityForecast - critical words tracking', () => {
    test('should track critical words in forecast data', () => {
      const reviewDate = '2024-01-01T00:00:00Z';
      const words = [
        createStudyWord({
          fsrs_state: 2,
          fsrs_stability: 1, // Very low stability = critical
          fsrs_last_review: reviewDate,
          fsrs_reps: 3,
        }),
        createStudyWord({
          fsrs_state: 2,
          fsrs_stability: 10, // High stability = not critical
          fsrs_last_review: reviewDate,
          fsrs_reps: 3,
        }),
      ];

      const result = calculateRetrievabilityForecast(words, 1);
      // The forecast should include criticalWords count
      // Word with stability 1 will have low retrievability (< 0.7 threshold)
      expect(result[0].criticalWords).toBeGreaterThan(0);
      expect(result[0].wordCount).toBe(2);
    });
  });
});
