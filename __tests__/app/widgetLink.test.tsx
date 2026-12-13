import { beforeEach, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import WordWidgetLink from '@/app/widget/[action]';
import { ROUTE_PATHS } from '@/constants/routes';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import { widgetBridge } from '@/services/widgets/native';
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  router: { dismissTo: jest.fn() },
  Redirect: jest.fn(() => null),
}));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: jest.fn() }));
jest.mock('@/services/widgets/native', () => ({ widgetBridge: { matchesOwner: jest.fn() } }));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));
jest.mock('@/services/reviewReminderJourney', () => ({ currentReminderSession: () => 'session' }));
const destination = () => jest.mocked(Redirect).mock.calls.at(-1)?.[0].href;
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useAuth)
    .mockReturnValue({ user: { id: 'active-owner' }, isLoading: false } as ReturnType<
      typeof useAuth
    >);
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'practice', v: 'token' });
  jest.mocked(widgetBridge!.matchesOwner).mockReturnValue(true);
});
test.each(['streak', 'practice'])('%s opens only the Practice dashboard', async action => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action, v: 'token' });
  await render(<WordWidgetLink />);
  expect(router.dismissTo).toHaveBeenCalledWith(ROUTE_PATHS.PRACTICE_TAB);
  expect(Redirect).not.toHaveBeenCalled();
  expect(analytics.track).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      destination: ROUTE_PATHS.PRACTICE_TAB,
      edition: 'personal',
      ...(action === 'streak' ? { widget_type: 'StudyStreak' } : {}),
    }),
  );
});
test('a stale streak link opens Practice without exposing private data', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'streak', v: 'old' });
  jest.mocked(widgetBridge!.matchesOwner).mockReturnValue(false);
  await render(<WordWidgetLink />);
  expect(router.dismissTo).toHaveBeenCalledWith(ROUTE_PATHS.PRACTICE_TAB);
  expect(analytics.track).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ edition: 'public' }),
  );
});
test('a cold streak link waits for session restoration and navigates once', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'streak' });
  jest.mocked(useAuth).mockReturnValueOnce({ isLoading: true } as ReturnType<typeof useAuth>);
  const { rerender } = await render(<WordWidgetLink />);
  expect(router.dismissTo).not.toHaveBeenCalled();
  await rerender(<WordWidgetLink />);
  await rerender(<WordWidgetLink />);
  expect(router.dismissTo).toHaveBeenCalledTimes(1);
  expect(router.dismissTo).toHaveBeenCalledWith(ROUTE_PATHS.PRACTICE_TAB);
});
test('unrecognized intents recover to Explore without counting a widget open', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'unknown' });
  await render(<WordWidgetLink />);
  expect(destination()).toBe(ROUTE_PATHS.EXPLORE_TAB);
  expect(analytics.track).not.toHaveBeenCalled();
});

test('a public widget word opens the exact occurrence in the full reader', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'word', p: '1.0' });
  await render(<WordWidgetLink />);
  expect(destination()).toEqual({
    pathname: ROUTE_PATHS.ARTICLE,
    params: { id: 559, sentenceId: 7107, wordId: 59292, disableAutoScroll: 'true', source: 'word' },
  });
});

test('a personal word link resolves only for the current generation', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'word', v: 'token', r: '18276' });
  const { rerender } = await render(<WordWidgetLink />);
  expect(destination()).toEqual({
    pathname: ROUTE_PATHS.WORD_DETAIL,
    params: { rootId: 18276 },
  });
  jest.mocked(widgetBridge!.matchesOwner).mockReturnValue(false);
  await rerender(<WordWidgetLink />);
  expect(destination()).toBe(ROUTE_PATHS.EXPLORE_TAB);
});

test('a verified article passage link opens the source sentence', async () => {
  jest
    .mocked(useLocalSearchParams)
    .mockReturnValue({ action: 'passage', v: 'token', a: '559', s: '7106' });
  await render(<WordWidgetLink />);
  expect(destination()).toEqual({
    pathname: ROUTE_PATHS.ARTICLE,
    params: { id: 559, sentenceId: 7106, disableAutoScroll: 'true', source: 'word' },
  });
});
