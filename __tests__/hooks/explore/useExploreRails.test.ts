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
  ...ids(page.opening),
  ...ids(page.words?.articles ?? []),
  ...page.discovery.flatMap(shelf => ids(shelf.articles)),
];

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
    mockWithWords = paired.slice(0, 40);
    read(7, 3);

    const { result } = await open(paired);
    const shown = shownIds(result.current);
    expect(new Set(shown).size).toBe(shown.length);
    const covers = shown.map(id => paired.find(entry => entry.id === id)?.image_url);
    expect(new Set(covers).size).toBe(covers.length);
    expect(result.current.opening).toHaveLength(3);
    expect(result.current.words?.articles).toHaveLength(8);
  });

  test('the first day has the first opening, and it holds until midnight', async () => {
    const { result, rerender } = await open();
    expect(ids(result.current.opening)).toEqual(BEGINNER_OPENINGS[0]);

    await rerender({ now: dayAfterJoining(1) - 11 * 60 * 1000 });
    expect(ids(result.current.opening)).toEqual(BEGINNER_OPENINGS[0]);
    await rerender({ now: dayAfterJoining(1) });
    expect(ids(result.current.opening)).toEqual(BEGINNER_OPENINGS[1]);
    await rerender({ now: dayAfterJoining(BEGINNER_OPENINGS.length) });
    expect(ids(result.current.opening)).toEqual(BEGINNER_OPENINGS[0]);
  });

  test('a refresh keeps the opening and deals the shelves again', async () => {
    const first = await open();
    const second = await open(LIBRARY, { refresh: 1 });
    expect(ids(second.result.current.opening)).toEqual(ids(first.result.current.opening));
    expect(shownIds(second.result.current)).not.toEqual(shownIds(first.result.current));
  });

  test('opening one of the three replaces that one and no other', async () => {
    const [lead, left, right] = BEGINNER_OPENINGS[0]!;
    const { result, rerender } = await open();
    read(lead, 4);
    await rerender({ now: FIRST_DAY });

    expect(result.current.halfRead.map(item => item.article.id)).toEqual([lead]);
    expect(ids(result.current.opening)).toEqual([BEGINNER_OPENINGS[1]![0], left, right]);
  });

  test('three finished texts open the whole library', async () => {
    read(1, 10);
    read(2, 10);
    const { result, rerender } = await open();
    expect(BEGINNER_OPENINGS).toContainEqual(ids(result.current.opening));
    read(3, 10);
    await rerender({ now: FIRST_DAY });
    expect(EVERYONE_OPENINGS).toContainEqual(ids(result.current.opening));
  });

  test('a library without the chosen texts still opens on three, easy ones first', async () => {
    const { result } = await open(LIBRARY.filter(entry => entry.id <= 60));
    expect(result.current.opening).toHaveLength(3);
    expect(result.current.opening.every(entry => entry.difficulty_level <= 3)).toBe(true);
  });

  test('someone who has read everything still finds three photographs', async () => {
    for (const entry of LIBRARY) read(entry.id, 10);
    const { result } = await open();
    expect(result.current.opening).toHaveLength(3);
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
    expect(result.current).toEqual({ halfRead: [], opening: [], words: null, discovery: [] });
  });
});

test('no text is named twice in a set of openings', () => {
  for (const openings of [BEGINNER_OPENINGS, EVERYONE_OPENINGS]) {
    expect(new Set(openings.flat()).size).toBe(openings.length * 3);
  }
});
