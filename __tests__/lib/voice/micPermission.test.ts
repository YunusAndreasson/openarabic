import { beforeEach, expect, jest, test } from '@jest/globals';
import { Platform } from 'react-native';
import { AudioManager } from 'react-native-audio-api';

import {
  __resetMicPermissionForTests,
  askForMicPermissionAgain,
  ensureMicPermission,
  getMicPermissionStatus,
  isMicPermissionPending,
} from '@/lib/voice/recording';

const check = jest.mocked(AudioManager.checkRecordingPermissions);
const request = jest.mocked(AudioManager.requestRecordingPermissions);

beforeEach(() => {
  __resetMicPermissionForTests();
  check.mockClear();
  request.mockClear();
  Platform.OS = 'android';
});

test('the dialog is pending from the ask until the answer', async () => {
  const dialog = Promise.withResolvers<'Granted'>();
  check.mockResolvedValue('Undetermined');
  request.mockReturnValue(dialog.promise);

  const asked = ensureMicPermission();
  expect(isMicPermissionPending()).toBe(true);
  dialog.resolve('Granted');
  expect(await asked).toBe(true);
  expect(isMicPermissionPending()).toBe(false);
});

test('Android puts its dialog up once more after one refusal', async () => {
  check.mockResolvedValue('Denied');
  request.mockResolvedValueOnce('Denied').mockResolvedValueOnce('Granted');
  expect(await ensureMicPermission()).toBe(false);

  expect(await askForMicPermissionAgain()).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
  expect(await getMicPermissionStatus()).toBe('granted');
});

test('a final refusal, and iOS, are left to Settings', async () => {
  check.mockResolvedValue('Undetermined');
  expect(await askForMicPermissionAgain()).toBe(false);

  Platform.OS = 'ios';
  check.mockResolvedValue('Denied');
  expect(await askForMicPermissionAgain()).toBe(false);
  expect(request).not.toHaveBeenCalled();
});
