import { redirectSystemPath } from '@/app/+native-intent';
import { getArticleShareLink, getWordShareLink } from '@/utils/publicShare';
import type { ArticleId, RootId } from '@/types/branded.types';

describe('redirectSystemPath', () => {
  test('turns the reset link fragment into params', () => {
    expect(
      redirectSystemPath({
        path: 'open-arabic://reset-password#access_token=a&refresh_token=r&type=recovery',
        initial: true,
      }),
    ).toBe('open-arabic://reset-password?access_token=a&refresh_token=r&type=recovery');
  });

  test.each(['streak', 'practice'])('sends the %s widget straight to Review', action => {
    expect(
      redirectSystemPath({ path: `open-arabic:///widget/${action}?v=a%2Bb`, initial: true }),
    ).toBe(`open-arabic:///review?source=widget&widget=${action}&v=a%2Bb`);
  });

  test('keeps word and passage widget links on their own route', () => {
    const path = 'open-arabic:///widget/word?v=a&r=12';
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });

  test('opens a shared text and a shared word in the app', () => {
    const go = (path: string | undefined) =>
      redirectSystemPath({ path: path ?? '', initial: true });
    const article = getArticleShareLink({
      id: 41 as ArticleId,
      title: 'The 7 sleepers',
      published: true,
    });
    const word = getWordShareLink({ id: 212 as RootId, letters: 'ك ت ب', meaning: 'to write' });

    expect(go(article?.url)).toBe('/article/41');
    expect(go(word?.url)).toBe('/dictionary/word?rootId=212');
    expect(go('https://www.openarabic.io/read/old-title-41/?utm_source=x#top')).toBe('/article/41');
    expect(go('https://openarabic.io/word/212')).toBe('/dictionary/word?rootId=212');
  });

  test.each([
    'https://openarabic.io/read/not-a-slug',
    'https://openarabic.io/read/12abc',
    'https://openarabic.io/category/history-3',
    'https://openarabic.io.example.com/read/x-41',
  ])('does not take %s for a page of ours', path => {
    expect(redirectSystemPath({ path, initial: true })).toBe(path);
  });

  test('leaves every other link alone', () => {
    const path = 'open-arabic://article/5#top';
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});
