/**
 * The claim this guards: "Nothing slipping" is a MEASUREMENT, and the due-words
 * sheet may only make it about words the forgetting curve can actually speak
 * for.
 *
 * `calculateRetrievabilityForecast` filters to practised words but still returns
 * one entry per forecast day, so an account with saved-but-never-reviewed words
 * comes back with a full forecast whose `wordCount` is 0 — and both critical
 * counts are 0, which previously rendered as an all-clear over an empty set.
 */
import { describe, expect, test } from '@jest/globals';

import { buildSlippingSummary } from '@/app/due-words';
import type { MemoryInsights } from '@/hooks/vocabulary/useMemoryInsights';

const insights = (overrides: Partial<MemoryInsights> = {}): MemoryInsights => ({
  currentRetrievability: 0,
  weekRetrievability: 0,
  criticalWords: 0,
  criticalWordsInWeek: 0,
  recallableWords: 0,
  measuredWords: 0,
  ...overrides,
});

describe('buildSlippingSummary', () => {
  test('says nothing when nothing is slipping, measured or not', () => {
    expect(buildSlippingSummary(insights({ measuredWords: 0 }))).toBeNull();
    expect(buildSlippingSummary(insights({ measuredWords: 12 }))).toBeNull();
  });

  test('names the counts when words are slipping', () => {
    const summary = buildSlippingSummary(insights({ criticalWords: 4, criticalWordsInWeek: 7 }));

    expect(summary).toBe('4 slipping · 7 more this week');
  });

  test('leaves out a count that is zero', () => {
    expect(buildSlippingSummary(insights({ criticalWords: 4 }))).toBe('4 slipping');
    expect(buildSlippingSummary(insights({ criticalWordsInWeek: 7 }))).toBe('7 slipping this week');
  });
});
