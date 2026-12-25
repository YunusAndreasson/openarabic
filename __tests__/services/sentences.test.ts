/**
 * sentencesService.getExamplesForRoots Tests
 *
 * The review card's example sentence comes from here. It is shaping logic over
 * two queries, and the shape is what the card depends on:
 *
 * - the use that shows the card's meaning wins, in the shortest whole sentence
 * - every root gets its own share of the rows, so common words can't use them up
 * - the whole sentence comes back, in reading order, so the card can grammar-
 *   colour every word rather than just the practised one
 * - the practised word is flagged from `root_id`, which is what lets the card
 *   mark it without matching the form against the sentence text
 *
 * Both queries go through `executeQuery`, so mocking that is enough — the
 * Supabase chain inside each thunk is never invoked.
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';

jest.mock('@/services/supabase', () => ({ supabase: { from: jest.fn() } }));

jest.mock('@/utils/supabaseHelpers', () => ({
  executeQuery: jest.fn(),
}));

import { sentencesService } from '@/services/sentences';
import type { RootId } from '@/types/branded.types';
import { executeQuery } from '@/utils/supabaseHelpers';

const mockExecuteQuery = jest.mocked(executeQuery);

const roots = (...ids: number[]) => ids as unknown as RootId[];

/** Queue the two round trips in order: word rows, then sentence rows. */
function respondWith(wordRows: unknown, sentenceRows: unknown) {
  mockExecuteQuery.mockResolvedValueOnce(wordRows as never);
  mockExecuteQuery.mockResolvedValueOnce(sentenceRows as never);
}

const use = (sentenceId: number, form: string, english = 'book', arabic = 'أ ب ت ث') => ({
  sentence_id: sentenceId,
  word_form: form,
  english,
  word_type: { name: 'Noun' },
  sentence: { arabic },
});
const rootRow = (id: number, ...uses: ReturnType<typeof use>[]) => ({
  id,
  meaning: 'the book',
  sentence_words: uses,
});
const sentence = (id: number, rootId: number) => ({
  id,
  arabic: 'الكتاب',
  english: 'the book',
  audio_url: '',
  sentence_words: [{ position: 1, word_form: 'الكتاب', english: 'the book', root_id: rootId }],
});

describe('sentencesService.getExamplesForRoots', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('makes no request at all for an empty root list', async () => {
    const result = await sentencesService.getExamplesForRoots([]);

    expect(result.size).toBe(0);
    expect(mockExecuteQuery).not.toHaveBeenCalled();
  });

  test('returns the whole sentence in reading order, with the target flagged', async () => {
    respondWith(
      [rootRow(42, use(7, 'الكتاب'))],
      [
        {
          id: 7,
          arabic: 'قرأت الكتاب',
          english: 'I read the book',
          audio_url: 'sentences/7.mp3',
          arabic_repeat: false,
          english_repeat: false,
          audio_url_bilingual: '',
          audio_url_english: '',
          sentence_words: [
            // Deliberately out of order: PostgREST does not promise nested-row
            // ordering, and reading order is the whole point of this payload.
            { position: 2, word_form: 'الكتاب', english: 'the book', root_id: 42 },
            { position: 1, word_form: 'قرأت', english: 'I read', root_id: 9 },
          ],
        },
      ],
    );

    const example = (await sentencesService.getExamplesForRoots(roots(42))).get(42);

    expect(example?.words.map(w => w.position)).toEqual([1, 2]);
    expect(example?.words.map(w => w.wordForm)).toEqual(['قرأت', 'الكتاب']);
    expect(example?.words.map(w => w.isTarget)).toEqual([false, true]);
    expect(example?.wordType).toBe('Noun');
    expect(example?.audioUrl).toBe('sentences/7.mp3');
  });

  test('flags every occurrence of the practised root, and nothing else', async () => {
    respondWith(
      [rootRow(42, use(7, 'الكتاب'))],
      [
        {
          id: 7,
          arabic: 'الكتاب و الكتاب',
          english: 'the book and the book',
          audio_url: '',
          arabic_repeat: false,
          english_repeat: false,
          audio_url_bilingual: '',
          audio_url_english: '',
          sentence_words: [
            { position: 1, word_form: 'الكتاب', english: 'the book', root_id: 42 },
            { position: 2, word_form: 'و', english: 'and', root_id: 3 },
            // Same surface form, different root — a string match would have
            // marked this one too.
            { position: 3, word_form: 'الكتاب', english: 'the writing', root_id: 77 },
          ],
        },
      ],
    );

    const example = (await sentencesService.getExamplesForRoots(roots(42))).get(42);

    expect(example?.words.map(w => w.isTarget)).toEqual([true, false, false]);
  });

  test.each([
    [
      'the use that carries the meaning on the card, before a shorter one',
      [use(7, 'كتب', 'he wrote'), use(8, 'كتابها', 'her Book', 'أ ب ت ث ج ح')],
    ],
    [
      'the shortest whole sentence',
      [use(7, 'الكتاب', 'the book', 'أ ب ت ث ج ح'), use(8, 'الكتاب', 'the book', 'أ ب ت ث')],
    ],
    [
      'a whole sentence before a fragment',
      [use(7, 'الكتاب', 'the book', 'الكتاب'), use(8, 'الكتاب', 'the book', 'أ ب ت ث ج ح')],
    ],
    [
      'more than an article in common with the meaning',
      [use(7, 'إلى', 'to the'), use(8, 'كتاب', 'book', 'أ ب ت ث ج ح')],
    ],
  ])('picks %s', async (_name, uses) => {
    respondWith([{ id: 42, meaning: 'the book', sentence_words: uses }], [sentence(8, 42)]);

    const example = (await sentencesService.getExamplesForRoots(roots(42))).get(42);

    expect(example?.sentenceId).toBe(8);
    expect(example?.wordForm).toBe(uses[1]?.word_form);
  });

  test('omits a root whose sentence did not come back rather than failing', async () => {
    respondWith([rootRow(42, use(7, 'الكتاب')), rootRow(9, use(99, 'قرأت'))], [sentence(7, 42)]);

    const examples = await sentencesService.getExamplesForRoots(roots(42, 9));

    expect(examples.has(42)).toBe(true);
    expect(examples.has(9)).toBe(false);
  });

  test('returns nothing when no word rows match', async () => {
    mockExecuteQuery.mockResolvedValueOnce([] as never);

    const examples = await sentencesService.getExamplesForRoots(roots(42));

    expect(examples.size).toBe(0);
    // The second round trip is never made — there is nothing to look up.
    expect(mockExecuteQuery).toHaveBeenCalledTimes(1);
  });
});

describe('sentencesService.getGlossAlternatesForRoots', () => {
  test('keeps each gloss once, as stored, and at most a dozen', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ english: `gloss ${i}` }));
    mockExecuteQuery.mockResolvedValueOnce([
      {
        id: 42,
        sentence_words: [{ english: ' Said ' }, { english: 'said' }, { english: '' }, ...many],
      },
      { id: 9, sentence_words: [] },
    ] as never);

    const glosses = await sentencesService.getGlossAlternatesForRoots(roots(42, 9));

    expect(glosses.get(42)?.slice(0, 2)).toEqual(['Said', 'gloss 0']);
    expect(glosses.get(42)).toHaveLength(12);
    expect(glosses.has(9)).toBe(false);
  });
});

/**
 * sentencesService.getSentencesByRootId Tests
 *
 * The word detail screen's examples. Same two-query shape as above, but the
 * selection logic is what these guard:
 *
 * - the limit is a limit on SENTENCES, not on occurrence rows. `sentence_words`
 *   holds one row per occurrence, so applying the limit before the dedupe let a
 *   word that appears twice in one sentence come back with two examples where
 *   the corpus had five
 * - the ranking is easiest-first, and it has to survive the second query, which
 *   cannot order by `difficulty_level` (that column lives on the child table)
 *   and returns `.in()` rows in an order Postgres does not promise
 * - an example carries the article it came from, and degrades to `null` rather
 *   than disappearing when that article is unpublished or hidden by RLS
 */
describe('sentencesService.getSentencesByRootId', () => {
  const TARGET = 7 as unknown as RootId;

  const occurrence = (sentenceId: number) => ({ sentence_id: sentenceId });

  const sentenceRow = (
    id: number,
    article: { id: number; title: string } | null = { id: 1, title: 'Bedouin Manners' },
  ) => ({
    id,
    position: 0,
    arabic: `جملة ${id}`,
    english: `sentence ${id}`,
    article_id: article?.id ?? 1,
    audio_url: '',
    audio_url_bilingual: '',
    audio_url_english: '',
    arabic_repeat: null,
    english_repeat: null,
    article,
    sentence_words: [],
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('the regression: duplicate occurrences no longer eat the limit', async () => {
    // Twelve occurrence rows across five distinct sentences, with the
    // duplicates deliberately packed into the first five rows — the exact shape
    // that used to return two examples.
    respondWith(
      [
        occurrence(10),
        occurrence(10),
        occurrence(10),
        occurrence(20),
        occurrence(20),
        occurrence(30),
        occurrence(30),
        occurrence(40),
        occurrence(40),
        occurrence(50),
        occurrence(50),
        occurrence(50),
      ],
      [10, 20, 30, 40, 50].map(id => sentenceRow(id)),
    );

    const result = await sentencesService.getSentencesByRootId(TARGET, 5);

    expect(result).toHaveLength(5);
    expect(result.map(sentence => sentence.id)).toEqual([10, 20, 30, 40, 50]);
  });

  test('the selection order survives the second query returning rows in another order', async () => {
    respondWith(
      [occurrence(30), occurrence(10), occurrence(20)],
      // Postgres does not promise `.in()` preserves the argument order, so the
      // parent query is mocked returning them sorted by id instead.
      [sentenceRow(10), sentenceRow(20), sentenceRow(30)],
    );

    const result = await sentencesService.getSentencesByRootId(TARGET, 5);

    expect(result.map(sentence => sentence.id)).toEqual([30, 10, 20]);
  });

  test('takes the first `limit` distinct sentences, i.e. the easiest ones', async () => {
    respondWith(
      [occurrence(10), occurrence(20), occurrence(30), occurrence(40)],
      [sentenceRow(10), sentenceRow(20)],
    );

    const result = await sentencesService.getSentencesByRootId(TARGET, 2);

    expect(result.map(sentence => sentence.id)).toEqual([10, 20]);
    // Only the two chosen ids reach the second query.
    expect(mockExecuteQuery).toHaveBeenCalledTimes(2);
  });

  test('carries the source article through, and keeps null null', async () => {
    respondWith([occurrence(10), occurrence(20)], [sentenceRow(10), sentenceRow(20, null)]);

    const result = await sentencesService.getSentencesByRootId(TARGET, 5);

    expect(result[0].article).toEqual({ id: 1, title: 'Bedouin Manners' });
    // An unpublished or RLS-hidden article costs the example its attribution,
    // never the example itself.
    expect(result[1].article).toBeNull();
    expect(result).toHaveLength(2);
  });

  test('never runs the second query when the word appears nowhere', async () => {
    mockExecuteQuery.mockResolvedValueOnce([] as never);

    const result = await sentencesService.getSentencesByRootId(TARGET, 5);

    expect(result).toEqual([]);
    expect(mockExecuteQuery).toHaveBeenCalledTimes(1);
  });

  test('sorts each sentence’s words into reading order', async () => {
    const withWords = {
      ...sentenceRow(10),
      sentence_words: [
        { id: 2, position: 2, word_form: 'b', english: 'b', root_id: 7, sentence_id: 10 },
        { id: 1, position: 1, word_form: 'a', english: 'a', root_id: 8, sentence_id: 10 },
      ],
    };
    respondWith([occurrence(10)], [withWords]);

    const result = await sentencesService.getSentencesByRootId(TARGET, 5);

    expect(result[0].sentence_words.map(word => word.position)).toEqual([1, 2]);
  });
});
