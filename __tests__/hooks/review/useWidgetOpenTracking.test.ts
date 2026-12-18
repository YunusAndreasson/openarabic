import { beforeEach, expect, jest, test } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';
import { ROUTE_PATHS } from '@/constants/routes';
import { useAuth } from '@/hooks/auth/useAuth';
import { useWidgetOpenTracking } from '@/hooks/review/useWidgetOpenTracking';
import { analytics } from '@/services/analytics';
import { widgetBridge } from '@/services/widgets/native';

jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: jest.fn() }));
jest.mock('@/services/widgets/native', () => ({ widgetBridge: { matchesOwner: jest.fn() } }));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));
jest.mock('@/services/reviewReminderJourney', () => ({ currentReminderSession: () => 'session' }));

const signedIn = { user: { id: 'owner' }, isLoading: false } as ReturnType<typeof useAuth>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useAuth).mockReturnValue(signedIn);
  jest.mocked(widgetBridge!.matchesOwner).mockReturnValue(true);
});

test('counts a streak widget open as personal for its owner', async () => {
  await renderHook(() => useWidgetOpenTracking('streak', 'token'));
  expect(analytics.track).toHaveBeenCalledTimes(1);
  expect(analytics.track).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      destination: ROUTE_PATHS.REVIEW,
      widget_type: 'StudyStreak',
      edition: 'personal',
    }),
  );
});

test('a stale link counts as public', async () => {
  jest.mocked(widgetBridge!.matchesOwner).mockReturnValue(false);
  await renderHook(() => useWidgetOpenTracking('practice', 'old'));
  expect(analytics.track).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ edition: 'public' }),
  );
});

test('a cold launch waits for the session and counts once', async () => {
  jest.mocked(useAuth).mockReturnValue({ isLoading: true } as ReturnType<typeof useAuth>);
  const { rerender } = await renderHook(() => useWidgetOpenTracking('practice', 'token'));
  expect(analytics.track).not.toHaveBeenCalled();
  jest.mocked(useAuth).mockReturnValue(signedIn);
  await rerender(undefined);
  await rerender(undefined);
  expect(analytics.track).toHaveBeenCalledTimes(1);
  expect(analytics.track).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ edition: 'personal' }),
  );
});

test('an ordinary Review open is not counted', async () => {
  await renderHook(() => useWidgetOpenTracking(undefined, undefined));
  expect(analytics.track).not.toHaveBeenCalled();
});
