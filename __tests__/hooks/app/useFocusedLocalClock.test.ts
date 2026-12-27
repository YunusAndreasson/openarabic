import { act, renderHook } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { AppState } from 'react-native';

import { useFocusedLocalClock, useFocusedLocalDay } from '@/hooks/app/useFocusedLocalClock';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));

describe('useFocusedLocalClock', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useIsFocused).mockReturnValue(true);
    jest.replaceProperty(AppState, 'currentState', 'active');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('refreshes across local midnight without a focus event', async () => {
    const beforeMidnight = new Date(2026, 10, 25, 23, 59, 58).getTime();
    jest.setSystemTime(beforeMidnight);
    const { result } = await renderHook(useFocusedLocalClock);

    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(beforeMidnight);
    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(new Date(2026, 10, 26).getTime());
  });

  it('wakes on the next learning deadline and stays still between deadlines', async () => {
    const start = new Date(2026, 10, 25, 12).getTime();
    jest.setSystemTime(start);
    const due = start + 2000;
    const { result } = await renderHook(() =>
      useFocusedLocalClock(now => (now < due ? due : Infinity)),
    );
    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(start);
    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(due);
    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(due);
  });

  it('refreshes for a wall clock jump on the same day', async () => {
    const earlier = new Date(2026, 10, 25, 12).getTime();
    const later = new Date(2026, 10, 25, 14).getTime();
    jest.setSystemTime(earlier);
    const { result } = await renderHook(useFocusedLocalClock);

    jest.setSystemTime(later);
    await act(() => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(later + 1000);
  });

  it('shows a new day only when there is one, not on every return to the screen', async () => {
    const morning = new Date(2026, 10, 25, 9).getTime();
    jest.setSystemTime(morning);
    const today = new Date(2026, 10, 25).getTime();
    const { result, rerender } = await renderHook(useFocusedLocalDay);
    expect(result.current).toBe(today);

    const leaveUntil = async (time: number) => {
      jest.mocked(useIsFocused).mockReturnValue(false);
      await rerender(undefined);
      jest.setSystemTime(time);
      jest.mocked(useIsFocused).mockReturnValue(true);
      await rerender(undefined);
    };
    await leaveUntil(morning + 60 * 60 * 1000);
    expect(result.current).toBe(today);
    await leaveUntil(new Date(2026, 10, 26, 7).getTime());
    expect(result.current).toBe(new Date(2026, 10, 26).getTime());
  });

  it('stops sampling off screen and refreshes on return', async () => {
    const start = new Date(2026, 10, 25, 23, 59, 59).getTime();
    jest.setSystemTime(start);
    const { result, rerender } = await renderHook(useFocusedLocalClock);

    jest.mocked(useIsFocused).mockReturnValue(false);
    await rerender(undefined);
    await act(() => jest.advanceTimersByTime(2000));
    expect(result.current).toBe(start);
    jest.mocked(useIsFocused).mockReturnValue(true);
    await rerender(undefined);
    expect(result.current).toBe(start + 2000);
  });
});
