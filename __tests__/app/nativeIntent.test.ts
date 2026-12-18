import { redirectSystemPath } from '@/app/+native-intent';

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

  test('leaves every other link alone', () => {
    const path = 'open-arabic://article/5#top';
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});
