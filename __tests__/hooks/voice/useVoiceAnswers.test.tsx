import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { STRINGS } from '@/constants/strings';
import { useVoiceAnswers } from '@/hooks/voice/useVoiceAnswers';

let mockState = 'absent';
jest.mock('@/services/voiceModelStore', () => ({
  probeVoiceModel: async () => ({ state: mockState }),
  voiceDownloadMegabytes: () => 720,
}));
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));

const open = async () => {
  const store = setupTestStore();
  const { result } = await renderHook(() => useVoiceAnswers(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    ),
  });
  return { store, result };
};

describe('useVoiceAnswers', () => {
  let alertSpy: jest.SpiedFunction<typeof Alert.alert>;

  beforeEach(() => {
    mockState = 'absent';
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(jest.fn());
  });

  test('names the download and starts nothing until it is accepted', async () => {
    const { store, result } = await open();
    expect(result.current.mode).toBe('off');

    await act(() => result.current.setMode('handsFree'));

    expect(alertSpy.mock.calls[0]?.[1]).toContain('720 MB');
    expect(store.getState().settings.voiceEnabled).toBe(false);

    await act(async () => {
      alertSpy.mock.calls[0]?.[2]
        ?.find(({ text }) => text === STRINGS.VOICE_DOWNLOAD_ACCEPT)
        ?.onPress?.();
    });
    expect(result.current.mode).toBe('handsFree');
  });

  test('asks nothing when the voice is already on the phone, or already on', async () => {
    mockState = 'ready';
    const { result } = await open();

    await act(() => result.current.setMode('tap'));
    expect(result.current.mode).toBe('tap');
    await act(() => result.current.setMode('handsFree'));
    expect(result.current.mode).toBe('handsFree');
    await act(() => result.current.setMode('off'));
    expect(result.current.mode).toBe('off');

    expect(alertSpy).not.toHaveBeenCalled();
  });
});
