/**
 * useExploreRails — every article rail on Explore, chosen together.
 *
 * The rails used to choose independently: a new learner saw one beginner pool
 * in three rails, and a half-read text sat both under "Continue reading" and in
 * a discovery rail, where its card opened at the top instead of resuming.
 *
 * `useMultipleFeaturedArticles` is mocked to a fixed pick that deliberately
 * overlaps the other rails, so the de-duplication has something to do.
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';

import { STRINGS } from '@/constants/strings';
import type { Article } from '@/types/articles.types';
import type { ArticleId } from '@/types/branded.types';

type ProgressRow = { last_sentence_read: number; total_sentences: number; updated_at: string };

const mockProgress = new Map<number, ProgressRow>();
let mockFeaturedPick: Article[] = [];
let mockIsPlaceholder = false;

jest.mock('@/hooks/articles/useReadingProgress', () => ({
  useBulkReadingProgress: () => ({
    data: mockProgress,
    isPlaceholderData: mockIsPlaceholder,
    isError: false,
  }),
}));

jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'reader' } }) }));

jest.mock('@/hooks/articles/useMultipleFeaturedArticles', () => ({
  MAX_FEATURED_ARTICLES: 10,
  useMultipleFeaturedArticles: () => ({ articles: mockFeaturedPick }),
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

// Beginner and short, beginner and long, advanced and short, advanced and long
const ARTICLES = [
  article(1, 1, 5),
  article(2, 2, 20),
  article(3, 1, 6),
  article(4, 5, 5),
  article(5, 5, 20),
  article(6, 3, 8),
];

const allRailIds = (rails: ReturnType<typeof useExploreRails>) => [
  ...(rails.lead?.items.map(item => item.article.id) ?? []),
  ...rails.featured.map(entry => entry.id),
  ...rails.discovery.flatMap(rail => rail.items.map(item => item.article.id)),
];

describe('useExploreRails', () => {
  beforeEach(() => {
    mockProgress.clear();
    mockFeaturedPick = [];
    mockIsPlaceholder = false;
  });

  test('shows every text at most once across the lead, featured and discovery rails', async () => {
    // Featured picks texts the starter rail and the discovery rails also want
    mockFeaturedPick = [ARTICLES[0]!, ARTICLES[1]!, ARTICLES[3]!];

    const { result } = await renderHook(() => useExploreRails(ARTICLES, 0, false));

    const shown = allRailIds(result.current);
    expect(new Set(shown).size).toBe(shown.length);
    expect(result.current.lead?.title).toBe(STRINGS.SECTION_GETTING_STARTED);
  });

  test('keeps a part-read text under Continue reading and out of every other rail', async () => {
    // 3 of 10 sentences: 30%
    mockProgress.set(1, { last_sentence_read: 2, total_sentences: 10, updated_at: '2026-10-01' });
    mockFeaturedPick = [ARTICLES[0]!, ARTICLES[2]!];

    const { result } = await renderHook(() => useExploreRails(ARTICLES, 0, false));
    const { lead, featured, discovery } = result.current;

    expect(lead?.title).toBe(STRINGS.CONTINUE_READING);
    expect(lead?.resumes).toBe(true);
    expect(lead?.items.map(item => item.article.id)).toEqual([1]);
    expect(featured.map(entry => entry.id)).not.toContain(1);
    expect(discovery.flatMap(rail => rail.items.map(item => item.article.id))).not.toContain(1);
  });

  // On a cold start the rails opened on "Getting started" and swapped to
  // "Continue reading" when the server answered.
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

    const { result, rerender } = await renderHook(() => useExploreRails(ARTICLES, 0, false));
    const opened = allRailIds(result.current);
    expect(result.current.lead?.title).toBe(STRINGS.CONTINUE_READING);

    mockIsPlaceholder = false;
    mockProgress.set(1, row);
    await rerender({});
    expect(allRailIds(result.current)).toEqual(opened);

    // The server has the last word, including that there is nothing.
    mockProgress.clear();
    await rerender({});
    expect(result.current.lead?.title).toBe(STRINGS.SECTION_GETTING_STARTED);
  });

  test('keeps a finished text out of the discovery rails', async () => {
    mockProgress.set(4, { last_sentence_read: 4, total_sentences: 5, updated_at: '2026-10-01' });

    const { result } = await renderHook(() => useExploreRails(ARTICLES, 0, false));

    expect(allRailIds(result.current)).not.toContain(4);
  });

  // The "Get started" card and a rail headed "Getting started" one line apart
  // said the same thing twice.
  test('drops the starter rail while the checklist is up, and leads Featured with its texts', async () => {
    const { result: withoutChecklist } = await renderHook(() =>
      useExploreRails(ARTICLES, 0, false),
    );
    const starterIds = withoutChecklist.current.lead?.items.map(item => item.article.id) ?? [];
    expect(starterIds.length).toBeGreaterThan(0);

    const { result } = await renderHook(() => useExploreRails(ARTICLES, 0, true));

    expect(result.current.lead).toBeNull();
    expect(result.current.featured.slice(0, starterIds.length).map(entry => entry.id)).toEqual(
      starterIds,
    );
  });

  test('a Continue reading rail stays while the checklist is up', async () => {
    mockProgress.set(2, { last_sentence_read: 4, total_sentences: 20, updated_at: '2026-10-01' });

    const { result } = await renderHook(() => useExploreRails(ARTICLES, 0, true));

    expect(result.current.lead?.title).toBe(STRINGS.CONTINUE_READING);
  });

  test('shows nothing without a catalogue', async () => {
    const { result } = await renderHook(() => useExploreRails([], 0, false));

    expect(result.current).toEqual({ lead: null, featured: [], discovery: [] });
  });

  test('a deep dive takes eight minutes or more', async () => {
    const texts = [article(1, 5, 28), article(2, 5, 29), article(3, 5, 60), article(4, 5, 16)];
    mockProgress.set(4, { last_sentence_read: 4, total_sentences: 16, updated_at: '2026-10-01' });
    const { result } = await renderHook(() => useExploreRails(texts, 1, false));
    const deepDives = result.current.discovery.find(rail => rail.key === 'long-reads');
    expect(deepDives?.items.map(item => item.article.id).sort()).toEqual([2, 3]);
  });

  // The personalised picks and the reader's progress answer seconds after the
  // page is up. The shelves used to be dealt again each time.
  test('a late pick or a text being opened leaves the shelves as they were', async () => {
    const library = Array.from({ length: 80 }, (_, index) =>
      article(index + 1, (index % 5) + 1, index % 2 ? 5 : 40),
    );
    mockProgress.set(80, { last_sentence_read: 1, total_sentences: 10, updated_at: '2026-10-01' });
    const { result, rerender } = await renderHook(() => useExploreRails(library, 0, false));
    const shelves = () =>
      result.current.discovery.map(rail => rail.items.map(item => item.article.id));
    const before = shelves();
    const leading = result.current.featured.map(entry => entry.id);

    mockFeaturedPick = library.slice(20, 40);
    await rerender({});
    expect(shelves()).toEqual(before);
    expect(result.current.featured.slice(0, leading.length).map(entry => entry.id)).toEqual(
      leading,
    );

    // Only the opened text goes: its shelf closes up and takes one more.
    const opened = before[0]![2]!;
    mockProgress.set(opened, {
      last_sentence_read: 1,
      total_sentences: 10,
      updated_at: '2026-10-01',
    });
    await rerender({});
    expect(shelves()[0]!.slice(0, 7)).toEqual(before[0]!.filter(id => id !== opened));
  });

  test('a featured card that turns out to be half-read is replaced at once', async () => {
    const library = Array.from({ length: 30 }, (_, index) => article(index + 1, 5, 5));
    const page = await renderHook(() => useExploreRails(library, 0, false));
    const [first, second] = page.result.current.featured;
    mockProgress.set(first!.id, {
      last_sentence_read: 1,
      total_sentences: 10,
      updated_at: '2026-10-01',
    });
    await page.rerender({});
    expect(page.result.current.featured).toHaveLength(2);
    expect(page.result.current.featured[0]!.id).toBe(second!.id);
  });

  test('a refresh deals the shelves again', async () => {
    const library = Array.from({ length: 80 }, (_, index) => article(index + 1, 1, 5));
    const first = await renderHook(() => useExploreRails(library, 0, true));
    const second = await renderHook(() => useExploreRails(library, 1, true));
    const shelf = (rails: ReturnType<typeof useExploreRails>) =>
      rails.discovery[0]!.items.map(item => item.article.id);
    expect(shelf(second.result.current)).not.toEqual(shelf(first.result.current));
  });

  test('texts that share a photograph are not shown together, and the shelf stays full', async () => {
    const library = Array.from({ length: 40 }, (_, index) => ({
      ...article(index + 1, 1, 5),
      image_url: `image-${Math.floor(index / 2)}.jpg`,
    }));
    const { result } = await renderHook(() => useExploreRails(library, 0, true));
    const { featured, discovery } = result.current;
    const covers = [...featured, ...discovery.flatMap(rail => rail.items.map(i => i.article))].map(
      entry => entry.image_url,
    );
    expect(new Set(covers).size).toBe(covers.length);
    expect(discovery[0]?.items).toHaveLength(8);
  });

  test('someone who has finished three texts is no longer getting started', async () => {
    const finish = (id: number) =>
      mockProgress.set(id, {
        last_sentence_read: 9,
        total_sentences: 10,
        updated_at: '2026-10-01',
      });
    finish(4);
    finish(5);
    const { result, rerender } = await renderHook(() => useExploreRails(ARTICLES, 0, false));
    expect(result.current.lead?.title).toBe(STRINGS.SECTION_GETTING_STARTED);

    finish(6);
    await rerender({});
    expect(result.current.lead).toBeNull();
  });
});
