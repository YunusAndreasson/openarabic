// What `router.push` turns an href object into, so these pin the URLs the
// builders produce rather than the shape of the object.
import { resolveHref } from 'expo-router/build/link/href';

import { ROUTE_PATHS } from '@/constants/routes';
import { articleId, categoryId, rootId } from '@/__tests__/helpers/ids';
import {
  getArticleRoute,
  getCategoryFilterRoute,
  readArticleOpenSource,
  getPracticeWordRoute,
  getWordDetailRoute,
} from '@/utils/routeBuilders';
import { readCoverFrame } from '@/utils/coverFrame';

describe('ROUTE_PATHS - /(tabs) prefix', () => {
  test('ensures tab routes include /(tabs) prefix', () => {
    expect(ROUTE_PATHS.EXPLORE_TAB.startsWith('/(tabs)/')).toBeTruthy();
    expect(ROUTE_PATHS.EXPLORE_FILTER.startsWith('/(tabs)/')).toBeTruthy();
    expect(ROUTE_PATHS.PRACTICE_TAB.startsWith('/(tabs)/')).toBeTruthy();
    expect(ROUTE_PATHS.PRACTICE_WORD.startsWith('/(tabs)/')).toBeTruthy();
    expect(ROUTE_PATHS.ACCOUNT.startsWith('/(tabs)/')).toBeTruthy();
    expect(ROUTE_PATHS.PRACTICE_DICTIONARY.startsWith('/(tabs)/')).toBeTruthy();
  });

  test('screens presented over any tab carry no /(tabs) prefix', () => {
    expect(ROUTE_PATHS.ARTICLE).toBe('/article/[id]');
    expect(ROUTE_PATHS.REVIEW).toBe('/review');
    expect(ROUTE_PATHS.WORD_DETAIL).toBe('/word-detail');
  });
});

describe('route builders', () => {
  test('the reader route is the bare id unless asked for more', () => {
    expect(resolveHref(getArticleRoute(articleId(5)))).toBe('/article/5');
    expect(resolveHref(getArticleRoute(articleId(5), { disableAutoScroll: false }))).toBe(
      '/article/5',
    );
  });

  test('the reader route carries the start position as the reader reads it', () => {
    expect(
      resolveHref(getArticleRoute(articleId(5), { disableAutoScroll: true, sentenceId: 12 })),
    ).toBe('/article/5?disableAutoScroll=true&sentenceId=12');
  });

  test('the reader route carries what opened it, and the reader reads it back', () => {
    expect(resolveHref(getArticleRoute(articleId(5), { source: 'continue' }))).toBe(
      '/article/5?source=continue',
    );
    expect(readArticleOpenSource('continue')).toBe('continue');
    // A deep link has none; a value a newer build sent is not trusted either
    expect(readArticleOpenSource(undefined)).toBe('other');
    expect(readArticleOpenSource('something-new')).toBe('other');
  });

  test('the reader route carries where the cover was tapped, and the reader reads it back', () => {
    const coverFrom = { x: 16, y: 540.25, width: 170.5, radius: 12 };
    const { params } = getArticleRoute(articleId(5), { coverFrom });

    expect(readCoverFrame(params.coverFrom)).toEqual({ ...coverFrom, y: 540.3 });
    expect(readCoverFrame(undefined)).toBeNull();
    expect(readCoverFrame('1,2,three,4')).toBeNull();
    expect(readCoverFrame('1,2')).toBeNull();
  });

  test('a category name is encoded exactly once', () => {
    expect(resolveHref(getCategoryFilterRoute(categoryId(3), 'Fiqh & 100%'))).toBe(
      '/(tabs)/explore/filter?id=3&name=Fiqh%20%26%20100%25',
    );
    expect(resolveHref(getCategoryFilterRoute(categoryId(3)))).toBe('/(tabs)/explore/filter?id=3');
  });

  test('the two word routes differ only in where they present', () => {
    expect(resolveHref(getPracticeWordRoute(rootId(9)))).toBe('/(tabs)/practice/word?rootId=9');
    expect(resolveHref(getWordDetailRoute(rootId(9)))).toBe('/word-detail?rootId=9');
  });
});
