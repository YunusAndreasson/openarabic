/**
 * Tests for the dictionary list's scope, search and sort composition.
 *
 * Two behaviours are worth guarding:
 *  - each scope delegates to the predicate that already defines that word
 *    elsewhere, so the dictionary can never disagree with the Practice screen
 *    or "Words to revisit" about what is due or what is struggling;
 *  - words with no FSRS measurement stay grouped, instead of ranking as the
 *    "easiest" word under one sort and the "weakest" under another.
 */

import { describe, expect, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { State } from 'ts-fsrs';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { LEECH_MIN_LAPSES } from '@/constants/fsrs';
import {
  DEPTH_BAND_SCOPES,
  HORIZON_BAND_SCOPES,
  isNarrowScope,
  useDictionaryList,
} from '@/hooks/vocabulary/useDictionaryList';
import { useMemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import { useReviewDepthDistribution } from '@/hooks/vocabulary/useReviewDepthDistribution';
import type { RootId } from '@/types/branded.types';
import type { StudyWord } from '@/types/vocabulary.types';

const HOUR_MS = 60 * 60 * 1000;

const withRoot = (word: StudyWord, letters: string, meaning: string): StudyWord =>
  ({
    ...word,
    root: { id: word.root_id, letters, meaning, audio_url: '', audio_url_en: '' },
  }) as StudyWord;

/** Graduated, not due for a while, never lapsed, comfortably mastered. */
const mastered = (root_id: number) =>
  createTestWord({
    root_id: root_id as RootId,
    fsrs_state: State.Review,
    fsrs_stability: 40,
    fsrs_difficulty: 4,
    fsrs_reps: 8,
    fsrs_lapses: 0,
    fsrs_due: new Date(Date.now() + 30 * 24 * HOUR_MS).toISOString(),
  });

/** Graduated but overdue, and has been forgotten enough to count as a leech. */
const struggling = (root_id: number) =>
  createTestWord({
    root_id: root_id as RootId,
    fsrs_state: State.Review,
    fsrs_stability: 2,
    fsrs_difficulty: 9,
    fsrs_reps: 12,
    fsrs_lapses: LEECH_MIN_LAPSES,
    fsrs_due: new Date(Date.now() - HOUR_MS).toISOString(),
  });

/**
 * Saved but never practised. Deliberately carries the *placeholder* values
 * `createInitialFSRSEntry` really writes — stability 0.4, difficulty 6.5, a
 * last_review stamped at save time — rather than nulls. Nulls would make the
 * unmeasured bucketing look correct while it silently never fired in production.
 */
const unmeasured = (root_id: number) =>
  createTestWord({
    root_id: root_id as RootId,
    fsrs_state: State.New,
    fsrs_stability: 0.4,
    fsrs_difficulty: 6.5,
    fsrs_reps: 0,
    fsrs_lapses: 0,
  });

/** Practised, with the FSRS values under test. */
const measured = (root_id: number, overrides: Partial<StudyWord>) =>
  createTestWord({
    root_id: root_id as RootId,
    fsrs_state: State.Review,
    fsrs_reps: 4,
    ...overrides,
  });

const ids = (words: StudyWord[]): number[] => words.map(word => word.root_id);

describe('dictionary search preparation', () => {
  test('preserves sorted order, ties and unmeasured-last while searching and clearing', async () => {
    const studyWords = [
      withRoot(unmeasured(4), 'ب', 'Shared new'),
      withRoot(measured(3, { fsrs_difficulty: 8 }), 'ت', 'Shared hard'),
      withRoot(measured(2, { fsrs_difficulty: 3 }), 'ث', 'Shared easy'),
      withRoot(measured(1, { fsrs_difficulty: 3 }), 'ج', 'Shared easy'),
    ];
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));
    await act(() => result.current.setSearchQuery('shared'));
    expect(ids(result.current.words)).toEqual([3, 1, 2, 4]);
    await act(() => result.current.selectSortField('difficulty'));
    expect(ids(result.current.words)).toEqual([1, 2, 3, 4]);
    await act(() => result.current.setSearchQuery(''));
    expect(ids(result.current.words)).toEqual([1, 2, 3, 4]);
    expect(ids(studyWords)).toEqual([4, 3, 2, 1]);
  });

  test('the chosen sort shows before the rows are ordered by it', async () => {
    const studyWords = [
      measured(1, { fsrs_difficulty: 3 }),
      measured(2, { fsrs_difficulty: 8 }),
      unmeasured(3),
    ];
    const seen: string[] = [];
    const { result } = await renderHook(() => {
      const list = useDictionaryList({ studyWords });
      seen.push(`${list.sortField}/${list.listSortField}`);
      return list;
    });
    const before = result.current.sortField;
    await act(() => result.current.selectSortField('difficulty'));
    expect(seen).toContain(`difficulty/${before}`);
    expect(result.current.listSortField).toBe('difficulty');
  });

  test('refreshes search text when cached words with the same IDs are replaced', async () => {
    const original = withRoot(mastered(1), 'التَّوْفِيق', 'Ṣayd');
    const { result, rerender } = await renderHook(
      ({ studyWords }: { studyWords: StudyWord[] }) => useDictionaryList({ studyWords }),
      { initialProps: { studyWords: [original] } },
    );
    await act(() => result.current.setSearchQuery('SAYD'));
    expect(ids(result.current.words)).toEqual([1]);
    await rerender({ studyWords: [withRoot(original, 'التَّوْفِيق', 'Changed')] });
    expect(result.current.words).toEqual([]);
    await act(() => result.current.setSearchQuery('التوفيق'));
    expect(ids(result.current.words)).toEqual([1]);
    await act(() => result.current.setSearchQuery('changedالتوفيق'));
    expect(result.current.words).toEqual([]);
  });
});

describe('useDictionaryList scopes', () => {
  const studyWords = [mastered(1), struggling(2), unmeasured(3)];

  test('defaults to showing everything', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    expect(result.current.scope).toBe('all');
    expect(result.current.words).toHaveLength(3);
    expect(result.current.totalCount).toBe(3);
  });

  test('due includes overdue words and new ones, which are always due', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.setScope('due'));

    expect(ids(result.current.words).sort()).toEqual([2, 3]);
  });

  test('struggling is the leech rule, so a mastered word never qualifies', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.setScope('struggling'));

    expect(ids(result.current.words)).toEqual([2]);
  });

  test('mastered excludes anything that has not graduated', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.setScope('mastered'));

    expect(ids(result.current.words)).toEqual([1]);
  });

  test('reports a count per scope so an empty one is visible before it is chosen', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    expect(result.current.scopeCounts).toEqual({
      all: 3,
      due: 2,
      struggling: 1,
      mastered: 1,
    });
  });

  test('totalCount stays the whole library while a scope narrows the list', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.setScope('mastered'));

    expect(result.current.words).toHaveLength(1);
    expect(result.current.totalCount).toBe(3);
  });

  test('an open due search and its picker count advance together with the clock', async () => {
    const due = Date.now() + HOUR_MS;
    const words = [
      withRoot({ ...mastered(1), fsrs_due: new Date(due).toISOString() }, 'كِتاب', 'book'),
    ];
    const { result, rerender } = await renderHook(
      (now: number) => useDictionaryList({ studyWords: words, initialScope: 'due', now }),
      { initialProps: due - 1 },
    );
    await act(() => result.current.setSearchQuery('book'));
    expect(result.current.words).toHaveLength(0);
    expect(result.current.scopeCounts.due).toBe(0);
    await rerender(due);
    expect(result.current.words).toEqual(words);
    expect(result.current.scopeCounts.due).toBe(1);
  });

  test('search asks its question inside the active scope', async () => {
    const words = [
      withRoot(mastered(1), 'كِتاب', 'book'),
      withRoot(struggling(2), 'مَدرَسة', 'book shop'),
    ];
    const { result } = await renderHook(() => useDictionaryList({ studyWords: words }));

    await act(() => result.current.setSearchQuery('book'));
    expect(ids(result.current.words).sort()).toEqual([1, 2]);

    await act(() => result.current.setScope('struggling'));
    expect(ids(result.current.words)).toEqual([2]);
  });
});

/**
 * The memory-horizon sheet counts words per band and opens the dictionary at
 * one. Those two surfaces must select the same words — a row that says "128"
 * and opens a list of 119 is worse than no row at all — so these tests assert
 * the scope against `useMemoryHorizonDistribution` itself rather than against a
 * hand-written expectation of it.
 */
describe('useDictionaryList horizon scopes', () => {
  const studyWords = [
    measured(1, { fsrs_stability: 1 }), // days
    measured(2, { fsrs_stability: 3 }), // days
    measured(3, { fsrs_stability: 10 }), // weeks
    measured(4, { fsrs_stability: 60 }), // months
    measured(5, { fsrs_stability: 400 }), // a year+
    unmeasured(6),
    unmeasured(7),
  ];

  test('each band shows exactly the words the memory sheet counts in it', async () => {
    const { result: list } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'horizon-days' }),
    );
    const { result: distribution } = await renderHook(() =>
      useMemoryHorizonDistribution(studyWords),
    );

    const counted = Object.fromEntries(
      distribution.current.bands.map(band => [band.key, band.count]),
    );

    expect(list.current.words).toHaveLength(counted.days as number);
    expect(ids(list.current.words).sort()).toEqual([1, 2]);

    for (const [band, scope] of Object.entries(HORIZON_BAND_SCOPES)) {
      const { result } = await renderHook(() =>
        useDictionaryList({ studyWords, initialScope: scope }),
      );
      expect(result.current.words).toHaveLength(counted[band] as number);
    }
  });

  test('not-started is the words with no horizon, placeholders included', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'horizon-none' }),
    );
    const { result: distribution } = await renderHook(() =>
      useMemoryHorizonDistribution(studyWords),
    );

    // The trap: a never-practised word carries stability 0.4, not null, so a
    // numeric test would file both of these under "days".
    expect(ids(result.current.words).sort()).toEqual([6, 7]);
    expect(result.current.words).toHaveLength(distribution.current.notStartedCount);
  });

  test('the five horizon scopes partition the collection, with no word in two', async () => {
    const scopes = [...Object.values(HORIZON_BAND_SCOPES), 'horizon-none' as const];
    const seen: number[] = [];
    for (const scope of scopes) {
      const { result } = await renderHook(() =>
        useDictionaryList({ studyWords, initialScope: scope }),
      );
      seen.push(...ids(result.current.words));
    }

    expect(seen).toHaveLength(studyWords.length);
    expect(new Set(seen).size).toBe(studyWords.length);
  });

  test('a band opens weakest-first, so the words about to leave it lead', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'horizon-days' }),
    );

    expect(result.current.sortField).toBe('strength');
    expect(result.current.sortDirection).toBe('asc');
    expect(ids(result.current.words)).toEqual([1, 2]);
  });

  test('not-started opens by when the words were saved — it has no strength to sort on', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'horizon-none' }),
    );

    expect(result.current.sortField).toBe('recent');
    expect(result.current.sortDirection).toBe('desc');
  });

  test('clearing returns to the whole dictionary', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'horizon-days' }),
    );

    await act(() => result.current.setScope('all'));

    expect(result.current.words).toHaveLength(studyWords.length);
  });
});

/**
 * The review-depth sheet does the same thing the memory sheet does — count words
 * per band, then open the dictionary at one — so it gets the same guarantee: a
 * row that says "58" must open a list of 58. Asserted against
 * `useReviewDepthDistribution` itself rather than a hand-written expectation, so
 * moving a boundary can never move only one of the two surfaces.
 */
describe('useDictionaryList depth scopes', () => {
  const studyWords = [
    measured(1, { fsrs_reps: 0, fsrs_state: State.New, fsrs_stability: 0.4 }),
    measured(2, { fsrs_reps: 1, fsrs_stability: 2 }),
    measured(3, { fsrs_reps: 3, fsrs_stability: 5 }),
    measured(4, { fsrs_reps: 4, fsrs_stability: 1 }),
    measured(5, { fsrs_reps: 7, fsrs_stability: 20 }),
    measured(6, { fsrs_reps: 30, fsrs_stability: 90 }),
  ];

  test('each band shows exactly the words the review-depth sheet counts in it', async () => {
    const { result: distribution } = await renderHook(() => useReviewDepthDistribution(studyWords));
    const counted = Object.fromEntries(
      distribution.current.bands.map(band => [band.key, band.count]),
    );

    for (const [band, scope] of Object.entries(DEPTH_BAND_SCOPES)) {
      const { result } = await renderHook(() =>
        useDictionaryList({ studyWords, initialScope: scope }),
      );
      expect(result.current.words).toHaveLength(counted[band] as number);
    }
  });

  test('the five depth scopes partition the collection, with no word in two', async () => {
    const seen: number[] = [];
    for (const scope of Object.values(DEPTH_BAND_SCOPES)) {
      const { result } = await renderHook(() =>
        useDictionaryList({ studyWords, initialScope: scope }),
      );
      seen.push(...ids(result.current.words));
    }

    expect(seen).toHaveLength(studyWords.length);
    expect(new Set(seen).size).toBe(studyWords.length);
  });

  test('a depth band opens weakest-first, so drilled-but-still-shaky words lead', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'depth-few' }),
    );

    expect(result.current.sortField).toBe('strength');
    expect(result.current.sortDirection).toBe('asc');
    // reps 4 (stability 1) before reps 3 (stability 5).
    expect(ids(result.current.words)).toEqual([4, 3]);
  });

  test('never-reviewed opens by when the words were saved — nothing to rank', async () => {
    const { result } = await renderHook(() =>
      useDictionaryList({ studyWords, initialScope: 'depth-none' }),
    );

    expect(result.current.sortField).toBe('recent');
    expect(result.current.sortDirection).toBe('desc');
  });

  test('every sheet-set scope is recognised as narrow, and no picker scope is', () => {
    // The route param is validated with this, so a scope the sheets can emit but
    // the validator does not know would silently open the whole dictionary.
    for (const scope of [
      ...Object.values(DEPTH_BAND_SCOPES),
      ...Object.values(HORIZON_BAND_SCOPES),
      'horizon-none',
    ]) {
      expect(isNarrowScope(scope)).toBe(true);
    }

    for (const scope of ['all', 'due', 'struggling', 'mastered', 'nonsense']) {
      expect(isNarrowScope(scope)).toBe(false);
    }
  });
});

describe('useDictionaryList sorting', () => {
  test('never-practised words stay grouped at the end under both directions', async () => {
    // The bug this guards: a never-practised word is ranked on placeholder
    // numbers (difficulty 6.5, stability 0.4) that measure nothing, so it landed
    // mid-table one way and dead last the other — an order the learner cannot
    // read, about a word whose own dot says "New".
    const studyWords = [
      unmeasured(3),
      measured(1, { fsrs_difficulty: 2, fsrs_stability: 1 }),
      measured(2, { fsrs_difficulty: 9, fsrs_stability: 30 }),
    ];

    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    // Default: difficulty, hardest first
    expect(ids(result.current.words)).toEqual([2, 1, 3]);

    // Flip to easiest first — the unmeasured word must not migrate to the top
    await act(() => result.current.selectSortField('difficulty'));
    expect(ids(result.current.words)).toEqual([1, 2, 3]);
  });

  test('the same holds for the strength sort', async () => {
    const studyWords = [
      unmeasured(3),
      measured(1, { fsrs_stability: 1, fsrs_difficulty: 5 }),
      measured(2, { fsrs_stability: 30, fsrs_difficulty: 5 }),
    ];

    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.selectSortField('strength'));
    expect(ids(result.current.words)).toEqual([1, 2, 3]);

    await act(() => result.current.selectSortField('strength'));
    expect(ids(result.current.words)).toEqual([2, 1, 3]);
  });

  test('re-selecting the active field flips direction; a new field resets it', async () => {
    const { result } = await renderHook(() => useDictionaryList({ studyWords: [mastered(1)] }));

    expect(result.current.sortDirection).toBe('desc');

    await act(() => result.current.selectSortField('difficulty'));
    expect(result.current.sortDirection).toBe('asc');

    await act(() => result.current.selectSortField('strength'));
    expect(result.current.sortField).toBe('strength');
    expect(result.current.sortDirection).toBe('asc'); // weakest memory first
  });

  test('the recent sort has nothing to bucket — every word has a created_at', async () => {
    const studyWords = [
      measured(1, { created_at: new Date(Date.now() - HOUR_MS).toISOString() }),
      unmeasured(2),
    ];

    const { result } = await renderHook(() => useDictionaryList({ studyWords }));

    await act(() => result.current.selectSortField('recent'));
    expect(ids(result.current.words)).toEqual([2, 1]);
  });
});
