/**
 * The player's options sheet: every choice applies on the tap, and the sheet
 * stays open to be heard.
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import PlaybackScreen from '@/app/playback';
import { STRINGS } from '@/constants/strings';
import { AudioLanguage } from '@/types/enums';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: mockBack }),
}));

let mockTimer = { sleepTimerEndTime: 0, sleepTimerMinutes: 0 };
const mockSet = jest.fn();
const mockCancel = jest.fn();
jest.mock('@/hooks/audio/useGlobalAudioState', () => ({
  useGlobalAudioState: () => ({
    ...mockTimer,
    onSleepTimerSet: mockSet,
    onSleepTimerCancel: mockCancel,
  }),
}));
const mockSetLanguage = jest.fn();
jest.mock('@/hooks/audio/useAudioLanguage', () => ({
  useAudioLanguage: () => ({
    audioLanguage: 'bilingual',
    setAudioLanguage: mockSetLanguage,
  }),
}));
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);
jest.mock('@/hooks/ui/useTextLayout', () => ({ useTextLayout: () => ({ crowded: false }) }));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));

const open = async () => {
  const store = setupTestStore();
  await render(
    <Provider store={store}>
      <PlaybackScreen />
    </Provider>,
  );
  return store;
};
const choice = (name: string) => screen.getByLabelText(name);
const isChosen = (name: string) => choice(name).props.accessibilityState.checked;

describe('Playback sheet', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockTimer = { sleepTimerEndTime: 0, sleepTimerMinutes: 0 };
  });

  test('speed and audio language apply at once and leave the sheet open', async () => {
    const store = await open();
    expect(isChosen('1×')).toBe(true);

    await fireEvent.press(choice('1.25×'));
    expect(store.getState().settings.articlePlaybackRate).toBe(1.25);
    expect(isChosen('1.25×')).toBe(true);

    await fireEvent.press(choice(STRINGS.AUDIO_LANGUAGE_ARABIC));
    expect(mockSetLanguage).toHaveBeenCalledWith(AudioLanguage.ARABIC_ONLY);
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('a length sets the timer; Off cancels it', async () => {
    await open();
    expect(isChosen(STRINGS.SLEEP_TIMER_OFF)).toBe(true);

    await fireEvent.press(choice('15 minutes'));
    expect(mockSet).toHaveBeenCalledWith(15);

    await fireEvent.press(choice(STRINGS.SLEEP_TIMER_OFF));
    expect(mockCancel).toHaveBeenCalledTimes(1);
  });

  test('a running timer marks its length and counts down', async () => {
    mockTimer = { sleepTimerEndTime: Date.now() + 90_000, sleepTimerMinutes: 15 };
    await open();

    expect(isChosen('15 minutes')).toBe(true);
    expect(screen.getByText('1:30 left')).toBeTruthy();
  });
});
