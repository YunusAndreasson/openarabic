import { beforeEach, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import WordWidgetLink from '@/app/widget/[action]';
import { ToExplore } from '@/components/common/ToExplore';
import { ROUTE_PATHS } from '@/constants/routes';
import { useAuth } from '@/hooks/auth/useAuth';
import { analytics } from '@/services/analytics';
import { widgetBridge } from '@/services/widgets/native';
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  Redirect: jest.fn(() => null),
}));
jest.mock('@/components/common/ToExplore', () => ({ ToExplore: jest.fn(() => null) }));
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
test.each(['streak', 'practice'])('%s opens Review and leaves the count to it', async action => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action, v: 'token' });
  await render(<WordWidgetLink />);
  expect(destination()).toEqual({
    pathname: ROUTE_PATHS.REVIEW,
    params: { source: 'widget', widget: action, v: 'token' },
  });
  expect(analytics.track).not.toHaveBeenCalled();
});
test('a cold streak link waits for session restoration', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'streak' });
  jest.mocked(useAuth).mockReturnValueOnce({ isLoading: true } as ReturnType<typeof useAuth>);
  const { rerender } = await render(<WordWidgetLink />);
  expect(Redirect).not.toHaveBeenCalled();
  await rerender(<WordWidgetLink />);
  expect(destination()).toEqual({
    pathname: ROUTE_PATHS.REVIEW,
    params: { source: 'widget', widget: 'streak' },
  });
});
test('unrecognized intents recover to Explore without counting a widget open', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ action: 'unknown' });
  await render(<WordWidgetLink />);
  expect(ToExplore).toHaveBeenCalled();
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
  expect(ToExplore).toHaveBeenCalled();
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
