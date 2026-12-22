/**
 * The sheet closes on either decision. While it leaves it keeps showing what
 * was decided on: it fits its contents, so swapping them would resize it, and
 * turning the timer off zeroes the end time, which flashed 0:00.
 */

import { act, fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import SleepTimerScreen from '@/app/sleep-timer';
import { STRINGS } from '@/constants/strings';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: mockBack }),
}));

let mockTimer = { isTimerActive: false, sleepTimerEndTime: 0 };
const mockSet = jest.fn();
const mockCancel = jest.fn();
jest.mock('@/hooks/audio/useGlobalAudioState', () => ({
  useGlobalAudioState: () => ({
    ...mockTimer,
    onSleepTimerSet: mockSet,
    onSleepTimerCancel: mockCancel,
  }),
}));
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);
jest.mock('@/hooks/ui/useTextLayout', () => ({ useTextLayout: () => ({ crowded: false }) }));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));

describe('Sleep timer sheet', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockTimer = { isTimerActive: false, sleepTimerEndTime: 0 };
  });

  test('keeps the last count on screen after the timer is turned off', async () => {
    mockTimer = { isTimerActive: true, sleepTimerEndTime: Date.now() + 90_000 };
    const screen = await render(<SleepTimerScreen />);
    expect(screen.getByText('1:30')).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByText(STRINGS.TURN_OFF_TIMER));
    });
    mockTimer = { isTimerActive: false, sleepTimerEndTime: 0 };
    await screen.rerender(<SleepTimerScreen />);

    expect(mockCancel).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1:30')).toBeTruthy();
    expect(screen.queryByText(STRINGS.SET_TIMER)).toBeNull();
  });

  test('keeps the options on screen after a timer is set', async () => {
    const screen = await render(<SleepTimerScreen />);
    await act(async () => {
      await fireEvent.press(screen.getByText(STRINGS.SET_TIMER));
    });
    mockTimer = { isTimerActive: true, sleepTimerEndTime: Date.now() + 900_000 };
    await screen.rerender(<SleepTimerScreen />);

    expect(mockSet).toHaveBeenCalledWith(15);
    expect(screen.getByText(STRINGS.SET_TIMER)).toBeTruthy();
  });
});
