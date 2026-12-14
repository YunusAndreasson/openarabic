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

  test('leaves every other link alone', () => {
    const path = 'open-arabic://article/5#top';
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});
