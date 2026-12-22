/**
 * Attaching a screenshot goes straight to the system photo picker.
 *
 * The picker needs no library permission, so nothing may ask for one: a learner
 * who refused it used to be unable to attach anything.
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
  toError: (error: unknown) => error,
}));

import { useScreenshotAttachment } from '@/hooks/account/useScreenshotAttachment';

describe('useScreenshotAttachment', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  const add = async () => {
    const { result } = await renderHook(() => useScreenshotAttachment());
    await act(async () => {
      await result.current.handleAddScreenshot();
    });
    return result;
  };

  test('opens the picker without asking for photo access', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///shot.png', width: 1, height: 1 }],
    });

    const result = await add();

    expect(result.current.screenshotUri).toBe('file:///shot.png');
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('closing the picker attaches nothing and says nothing', async () => {
    jest
      .mocked(ImagePicker.launchImageLibraryAsync)
      .mockResolvedValue({ canceled: true, assets: null });

    const result = await add();

    expect(result.current.screenshotUri).toBeNull();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});
