/**
 * useExploreRails: every text on Explore, chosen together, so none appears twice
 * and a half-read one always resumes.
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';

import { BEGINNER_OPENINGS, EVERYONE_OPENINGS } from '@/constants/exploreOpenings';
import type { Article } from '@/types/articles.types';
import type { ArticleId } from '@/types/branded.types';

type ProgressRow = { last_sentence_read: number; total_sentences: number; updated_at: string };

const mockProgress = new Map<number, ProgressRow>();
let mockWithWords: Article[] = [];
let mockIsPlaceholder = false;

jest.mock('@/hooks/articles/useReadingProgress', () => ({
  useBulkReadingProgress: () => ({
    data: mockProgress,
    isPlaceholderData: mockIsPlaceholder,
    isError: false,
  }),
}));

const JOINED = new Date(2026, 9, 1, 23, 30);
const mockUser = { id: 'reader', created_at: JOINED.toISOString() };
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));

jest.mock('@/hooks/articles/useArticlesByDueWords', () => ({
  useArticlesByDueWords: () => ({ articles: mockWithWords }),
}));

import { useExploreRails } from '@/hooks/explore/useExploreRails';
import { saveReadingProgress } from '@/utils/savedReadingProgress';

const article = (id: number, difficulty: number, sentences: number) =>
  ({
    id,
    title: `Text ${id}`,
    difficulty_level: difficulty,
    image_url: `image-${id}.jpg`,
    article_sentences: Array.from({ length: sentences }, (_, index) => ({ id: index })),
  }) as unknown as Article;

/** `days` after the learner joined, a little after midnight. */
const dayAfterJoining = (days: number) => new Date(2026, 9, 1 + days, 0, 10).getTime();
const FIRST_DAY = JOINED.getTime();

/** Every text the openings name, as easy and short, and 60 others. */
const LIBRARY = [
  ...[...BEGINNER_OPENINGS, ...EVERYONE_OPENINGS].flat().map(id => article(id, 1, 5)),
  ...Array.from({ length: 60 }, (_, index) =>
    article(index + 1, (index % 5) + 1, index % 2 ? 5 : 40),
  ),
];

const ids = (articles: Article[]) => articles.map(entry => entry.id as number);
const shownIds = (page: ReturnType<typeof useExploreRails>) => [
  ...page.halfRead.map(item => item.article.id as number),
  ...ids([...page.opening.leads, ...page.opening.pair]),
  ...ids(page.words?.articles ?? []),
  ...page.discovery.flatMap(shelf => ids(shelf.articles)),
];

/** The day's lead and the pair under it: one hand-picked set, until a text in it is opened. */
const setOf = ({ opening: { leads, pair } }: ReturnType<typeof useExploreRails>) =>
  ids([...leads.slice(0, 1), ...pair]);

const read = (id: number, sentences: number, updated_at = '2026-10-01') =>
  mockProgress.set(id, { last_sentence_read: sentences - 1, total_sentences: 10, updated_at });

const open = (articles = LIBRARY, { refresh = 0, now = FIRST_DAY } = {}) =>
  renderHook((props: { now: number }) => useExploreRails(articles, refresh, props.now), {
    initialProps: { now },
  });

describe('useExploreRails', () => {
  beforeEach(() => {
    mockProgress.clear();
    mockWithWords = [];
    mockIsPlaceholder = false;
  });

  test('shows every text and every photograph at most once', async () => {
    const paired = LIBRARY.map((entry, index) => ({
      ...entry,
      image_url: `image-${Math.floor(index / 2)}.jpg`,
    }));
    mockWithWords = paired.slice(0, 60);
    read(7, 3);

    const { result } = await open(paired);
    const shown = shownIds(result.current);
    expect(new Set(shown).size).toBe(shown.length);
    const covers = shown.map(id => paired.find(entry => entry.id === id)?.image_url);
    expect(new Set(covers).size).toBe(covers.length);
    expect(result.current.opening.leads).toHaveLength(6);
    expect(result.current.opening.pair).toHaveLength(2);
    expect(result.current.words?.articles).toHaveLength(8);
  });

  test('the first day has the first opening, and it holds until midnight', async () => {
    const { result, rerender } = await open();
    expect(setOf(result.current)).toEqual(BEGINNER_OPENINGS[0]);

    await rerender({ now: dayAfterJoining(1) - 11 * 60 * 1000 });
    expect(setOf(result.current)).toEqual(BEGINNER_OPENINGS[0]);
    await rerender({ now: dayAfterJoining(1) });
    expect(setOf(result.current)).toEqual(BEGINNER_OPENINGS[1]);
    await rerender({ now: dayAfterJoining(BEGINNER_OPENINGS.length) });
    expect(setOf(result.current)).toEqual(BEGINNER_OPENINGS[0]);
  });

  test('a refresh keeps the opening and deals the shelves again', async () => {
    const first = await open();
    const second = await open(LIBRARY, { refresh: 1 });
    expect(second.result.current.opening).toEqual(first.result.current.opening);
    expect(shownIds(second.result.current)).not.toEqual(shownIds(first.result.current));
  });

  test('the leads of other sets stand beside the first, and tomorrow has others', async () => {
    const { result, rerender } = await open();
    const today = ids(result.current.opening.leads);
    expect(today).toEqual([0, 3, 6, 1, 4, 7].map(set => BEGINNER_OPENINGS[set]![0]));

    for (const id of [1, 2, 3]) read(id, 10);
    await rerender({ now: FIRST_DAY });
    const everyone = ids(result.current.opening.leads);
    expect(everyone).toHaveLength(6);
    await rerender({ now: dayAfterJoining(1) });
    expect(everyone).not.toContain(ids(result.current.opening.leads)[0]);
  });

  test('beside the first lead only titles of one line stand', async () => {
    const [first, ...others] = [0, 3, 6, 1, 4, 7].map(set => BEGINNER_OPENINGS[set]![0]);
    const long = 'A title far too long for one line';
    const { result } = await open(
      LIBRARY.map(entry =>
        entry.id === first || entry.id === others[0] ? { ...entry, title: long } : entry,
      ),
    );
    const leads = ids(result.current.opening.leads);
    expect(leads).toHaveLength(6);
    expect(leads[0]).toBe(first);
    expect(leads).not.toContain(others[0]);
  });

  test('a text that is opened leaves the row, and the next one moves up', async () => {
    const [lead, ...pair] = BEGINNER_OPENINGS[0]!;
    const { result, rerender } = await open();
    const [, ...others] = ids(result.current.opening.leads);
    read(lead, 4);
    await rerender({ now: FIRST_DAY });

    expect(result.current.halfRead.map(item => item.article.id)).toEqual([lead]);
    expect(ids(result.current.opening.leads).slice(0, 5)).toEqual(others);
    expect(ids(result.current.opening.pair)).toEqual(pair);
  });

  test('a text opened from the pair gives its place to another', async () => {
    const [, left, right] = BEGINNER_OPENINGS[0]!;
    const { result, rerender } = await open();
    const leads = ids(result.current.opening.leads);
    read(left, 4);
    await rerender({ now: FIRST_DAY });

    expect(ids(result.current.opening.leads)).toEqual(leads);
    expect(ids(result.current.opening.pair)).toEqual([BEGINNER_OPENINGS[1]![1], right]);
  });

  test('three finished texts open the whole library', async () => {
    read(1, 10);
    read(2, 10);
    const { result, rerender } = await open();
    expect(BEGINNER_OPENINGS).toContainEqual(setOf(result.current));
    read(3, 10);
    await rerender({ now: FIRST_DAY });
    expect(EVERYONE_OPENINGS).toContainEqual(setOf(result.current));
  });

  test('a library without the chosen texts still opens, on easy ones first', async () => {
    const { result } = await open(LIBRARY.filter(entry => entry.id <= 60));
    const { leads, pair } = result.current.opening;
    expect([leads.length, pair.length]).toEqual([6, 2]);
    expect([...leads, ...pair].every(entry => entry.difficulty_level <= 3)).toBe(true);
  });

  test('someone who has read everything still finds photographs', async () => {
    for (const entry of LIBRARY) read(entry.id, 10);
    const { result } = await open();
    expect(result.current.opening.leads).toHaveLength(6);
    expect(result.current.opening.pair).toHaveLength(2);
    expect(result.current.discovery).toEqual([]);
  });

  test('half-read texts lead, the last one read first', async () => {
    read(1, 3, '2026-10-01');
    read(2, 3, '2026-10-03');
    const { result } = await open();
    expect(result.current.halfRead).toMatchObject([
      { article: { id: 2 }, progress: 30 },
      { article: { id: 1 }, progress: 30 },
    ]);
    expect(shownIds(result.current).filter(id => id === 1)).toHaveLength(1);
  });

  // On a cold start the page opened without the half-read texts and moved down
  // when the server answered.
  test('opens on what the device last knew, and stays there when the server agrees', async () => {
    const row = {
      article_id: 1,
      user_id: 'reader',
      last_sentence_read: 2,
      total_sentences: 10,
      created_at: null,
      updated_at: '2026-10-01',
    };
    await saveReadingProgress('reader', new Map([[1 as ArticleId, row]]));
    mockIsPlaceholder = true;

    const { result, rerender } = await open();
    const opened = shownIds(result.current);
    expect(result.current.halfRead).toHaveLength(1);

    mockIsPlaceholder = false;
    mockProgress.set(1, row);
    await rerender({ now: FIRST_DAY });
    expect(shownIds(result.current)).toEqual(opened);

    // The server has the last word, including that there is nothing.
    mockProgress.clear();
    await rerender({ now: FIRST_DAY });
    expect(result.current.halfRead).toEqual([]);
  });

  test('a finished text is on no shelf', async () => {
    const { result, rerender } = await open();
    const [first] = ids(result.current.discovery[0]!.articles);
    read(first!, 10);
    await rerender({ now: FIRST_DAY });
    expect(shownIds(result.current)).not.toContain(first);
  });

  test('a deep dive takes eight minutes or more', async () => {
    const texts = [...LIBRARY, article(901, 5, 28), article(902, 5, 29), article(903, 5, 60)];
    const { result } = await open(texts.filter(entry => entry.id > 100));
    const deepDives = result.current.discovery.find(shelf => shelf.key === 'long-reads');
    expect(ids(deepDives!.articles).sort()).toEqual([902, 903]);
  });

  // The learner's words answer seconds after the page is up.
  test('words that arrive late leave the page as it was, and keep their order', async () => {
    const { result, rerender } = await open();
    const before = shownIds(result.current);
    expect(result.current.words).toBeNull();

    mockWithWords = LIBRARY.slice(20);
    await rerender({ now: FIRST_DAY });
    const order = ids(result.current.words!.articles);
    expect(order).toHaveLength(8);
    expect(shownIds(result.current).filter(id => !order.includes(id))).toEqual(before);

    mockWithWords = LIBRARY.slice(20).reverse();
    await rerender({ now: FIRST_DAY });
    expect(ids(result.current.words!.articles)).toEqual(order);
  });

  test('two texts with the learner’s words are not a shelf', async () => {
    mockWithWords = LIBRARY.slice(-2);
    const { result } = await open();
    expect(result.current.words).toBeNull();
  });

  test('shows nothing without a catalogue', async () => {
    const { result } = await open([]);
    expect(result.current).toEqual({
      halfRead: [],
      opening: { leads: [], pair: [] },
      words: null,
      discovery: [],
    });
  });
});

test('no text is named twice in a set of openings', () => {
  for (const openings of [BEGINNER_OPENINGS, EVERYONE_OPENINGS]) {
    expect(new Set(openings.flat()).size).toBe(openings.length * 3);
    // The row of leads steps three sets at a time, and must reach them all.
    expect(openings.length % 3).not.toBe(0);
  }
});
