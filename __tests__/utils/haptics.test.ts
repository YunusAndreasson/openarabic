/**
 * Haptics Tests
 *
 * Tests haptic feedback debouncing logic and platform routing.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - uses fake timers
 * - Note: No jest.mocked() needed - inline mock pattern
 */

import { beforeEach, afterEach, describe, expect, test, jest } from '@jest/globals';
import { Platform } from 'react-native';

import {
  commitFeedback,
  errorFeedback,
  lightFeedback,
  mediumFeedback,
  selectionFeedback,
  successFeedback,
  toggleFeedback,
  warningFeedback,
} from '@/utils/haptics';

// expo-haptics is the global mock (__mocks__/expo-haptics.js): every function
// returns Promise<void> in every test, so utils/haptics can attach the .catch()
// that swallows "no haptics engine". A local factory here had its
// implementations stripped by `resetMocks`.

// The settings gate reads the store directly (module singleton, no subscription),
// so drive it from here rather than standing up a real store per case.
const mockSettings: { hapticsEnabled?: boolean } = {};
jest.mock('@/store/store', () => ({
  store: { getState: () => ({ settings: mockSettings }) },
}));

// Android at a given API level: on a device `Platform.Version` is the SDK_INT
// integer. Both properties are restored after each test (restoreMocks).
const onAndroid = (apiLevel: number): void => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.replaceProperty(Platform, 'Version', apiLevel);
};

// The API level each constant arrived in: `addedInSdk` in expo-haptics'
// android/.../arguments/HapticsTypes.kt. The native module rejects a constant
// the OS predates, and the helpers swallow the rejection, so a constant passed
// below its level is a haptic silently lost.
const ADDED_IN_SDK: Record<string, number> = {
  Clock_Tick: 1,
  Context_Click: 1,
  Keyboard_Tap: 1,
  Long_Press: 1,
  Virtual_Key: 1,
  Confirm: 30,
  Reject: 30,
  Toggle_On: 34,
  Toggle_Off: 34,
};

// How hard Android plays each constant, faintest first: texture tick, tick,
// click, heavy click, double click (AOSP's HapticFeedbackVibrationProvider, and
// PhoneWindowManager before Android 14).
const ANDROID_STRENGTH: Record<string, number> = {
  Clock_Tick: 0,
  Context_Click: 1,
  Virtual_Key: 2,
  Confirm: 2,
  Long_Press: 3,
  Reject: 4,
};

describe('haptics', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockSettings.hapticsEnabled = true;
  });

  afterEach(() => {
    // Flush the module-level debounce-release timeout so the block flag from
    // this test's haptic calls doesn't leak into the next test.
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('prevents double selectionFeedback within debounce window', () => {
    const { selectionAsync } = require('expo-haptics');

    selectionFeedback();
    selectionFeedback();

    // Only first call should pass
    expect(selectionAsync).toHaveBeenCalledTimes(1);

    // Advance time past debounce and call again
    jest.advanceTimersByTime(60);
    selectionFeedback();
    expect(selectionAsync).toHaveBeenCalledTimes(2);
  });

  // Regression: the debounce used to be a single global flag, so two
  // semantically DIFFERENT haptics landing in the same 50ms silently dropped
  // the second — e.g. a reveal followed straight away by a grade, or a mic
  // going live on the heels of the tap that armed it. The user then felt a
  // random subset of the feedback the UI was trying to give.
  test('does not let one pattern swallow a different pattern', () => {
    const { selectionAsync, impactAsync } = require('expo-haptics');

    selectionFeedback();
    lightFeedback();
    commitFeedback();

    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(impactAsync).toHaveBeenCalledTimes(2); // light + rigid commit
  });

  test('commitFeedback uses the rigid impact on iOS', () => {
    const { impactAsync, ImpactFeedbackStyle } = require('expo-haptics');

    commitFeedback();

    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Rigid);
  });

  // Regression: commit was Clock_Tick, the faintest constant Android has, and
  // light was Virtual_Key, so a recalled card was weaker than "Guessed" and
  // weaker than the press that revealed it.
  test.each([26, 29, 30, 34, 36])('the ladder climbs on Android %i', apiLevel => {
    const { performAndroidHapticsAsync } = require('expo-haptics');
    onAndroid(apiLevel);

    selectionFeedback();
    lightFeedback();
    commitFeedback();
    errorFeedback();

    const strengths = performAndroidHapticsAsync.mock.calls.map(
      (call: unknown[]) => ANDROID_STRENGTH[String(call[0])],
    );
    expect(strengths).toEqual([0, 1, 2, apiLevel < 30 ? 3 : 4]);
  });

  test('a held finger is firmer than a press on both platforms', () => {
    const {
      impactAsync,
      performAndroidHapticsAsync,
      AndroidHaptics,
      ImpactFeedbackStyle,
    } = require('expo-haptics');

    mediumFeedback();
    expect(impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Medium);

    jest.advanceTimersByTime(60);
    onAndroid(34);
    mediumFeedback();
    expect(performAndroidHapticsAsync).toHaveBeenCalledWith(AndroidHaptics.Long_Press);
  });

  test('a switch has its own pair on Android 14, a tick everywhere else', () => {
    const { performAndroidHapticsAsync, selectionAsync, AndroidHaptics } = require('expo-haptics');

    toggleFeedback(true);
    expect(selectionAsync).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(60);
    onAndroid(34);
    toggleFeedback(true);
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Toggle_On);
    toggleFeedback(false);
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Toggle_Off);

    jest.advanceTimersByTime(60);
    onAndroid(33);
    toggleFeedback(true);
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Clock_Tick);
  });

  test('warningFeedback uses the iOS warning notification', () => {
    const { notificationAsync, NotificationFeedbackType } = require('expo-haptics');

    warningFeedback();

    expect(notificationAsync).toHaveBeenCalledWith(NotificationFeedbackType.Warning);
  });

  test('warningFeedback uses Reject on Android 11 and later', () => {
    const { performAndroidHapticsAsync, AndroidHaptics } = require('expo-haptics');
    onAndroid(30);

    warningFeedback();

    expect(performAndroidHapticsAsync).toHaveBeenCalledWith(AndroidHaptics.Reject);
  });

  // Regression, and the reason this whole feature was dead for most of the
  // install base: `hapticsEnabled` is ABSENT from state persisted before the
  // flag shipped (the settings slice has been persisted since Feb 2025, the flag
  // was added Nov 2025, and persistConfig has no migrate). A truthiness check
  // read that as "off" and silently muted every haptic in the app — invisible on
  // a fresh install, which is why it survived.
  test('fires when hapticsEnabled is absent from persisted state', () => {
    const { selectionAsync } = require('expo-haptics');
    delete mockSettings.hapticsEnabled;

    selectionFeedback();

    expect(selectionAsync).toHaveBeenCalledTimes(1);
  });

  test('stays silent when hapticsEnabled is explicitly false', () => {
    const { selectionAsync } = require('expo-haptics');
    mockSettings.hapticsEnabled = false;

    selectionFeedback();

    expect(selectionAsync).not.toHaveBeenCalled();
  });

  test('routes through performAndroidHapticsAsync on Android (haptics engine, not Vibrator)', () => {
    const { selectionAsync, performAndroidHapticsAsync, AndroidHaptics } = require('expo-haptics');
    onAndroid(34);

    selectionFeedback();

    expect(performAndroidHapticsAsync).toHaveBeenCalledWith(AndroidHaptics.Clock_Tick);
    expect(selectionAsync).not.toHaveBeenCalled();
  });

  // Regression: Confirm and Reject arrived in API 30, and the app's minSdk is
  // 26. Passed to an older OS they were rejected and the rejection swallowed, so
  // success, warning and error were silent on Android 8–10 with nothing in any
  // log.
  test('falls back to a constant the OS has below each API floor', () => {
    const { performAndroidHapticsAsync, AndroidHaptics } = require('expo-haptics');

    onAndroid(29);
    successFeedback();
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Virtual_Key);
    warningFeedback();
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Long_Press);
    errorFeedback();
    expect(performAndroidHapticsAsync).toHaveBeenLastCalledWith(AndroidHaptics.Long_Press);
  });

  test.each([26, 27, 29, 30, 33, 34, 36])(
    'every pattern on API %i asks for a constant that API level has',
    apiLevel => {
      const { performAndroidHapticsAsync } = require('expo-haptics');
      onAndroid(apiLevel);

      const patterns = [
        selectionFeedback,
        () => toggleFeedback(true),
        () => toggleFeedback(false),
        lightFeedback,
        mediumFeedback,
        commitFeedback,
        successFeedback,
        warningFeedback,
        errorFeedback,
      ];
      for (const pattern of patterns) {
        pattern();
      }

      expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(patterns.length);
      // A constant missing from ADDED_IN_SDK counts as unavailable: add its
      // level from HapticsTypes.kt rather than loosening this.
      const unavailable = performAndroidHapticsAsync.mock.calls
        .map((call: unknown[]) => String(call[0]))
        .filter((constant: string) => (ADDED_IN_SDK[constant] ?? Infinity) > apiLevel);
      expect(unavailable).toEqual([]);
    },
  );

  // Regression: devices without a haptics engine reject the native call. These
  // helpers are fire-and-forget, so an unhandled rejection was reaching Sentry on
  // every tap — it was the single largest source of production errors.
  test('swallows a rejected haptic instead of leaking an unhandled rejection', async () => {
    jest.useRealTimers();
    const { selectionAsync } = require('expo-haptics');
    selectionAsync.mockRejectedValue(new Error('A haptics engine is not available on this device'));

    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);

    expect(() => selectionFeedback()).not.toThrow();
    // Let the microtask queue drain so an unattached rejection would surface.
    await new Promise(resolve => setImmediate(resolve));

    process.off('unhandledRejection', unhandled);
    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(unhandled).not.toHaveBeenCalled();

    // Let this call's real debounce timer release its module-level key before
    // the next test. Test order must not decide whether selection haptics fire.
    await new Promise(resolve => setTimeout(resolve, 60));
    jest.useFakeTimers();
  });

  test('swallows a rejected Android haptic too', async () => {
    jest.useRealTimers();
    const { performAndroidHapticsAsync } = require('expo-haptics');
    jest.replaceProperty(Platform, 'OS', 'android');
    performAndroidHapticsAsync.mockRejectedValue(new Error('A haptics engine is not available'));

    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);

    expect(() => selectionFeedback()).not.toThrow();
    await new Promise(resolve => setImmediate(resolve));

    process.off('unhandledRejection', unhandled);
    expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
    expect(unhandled).not.toHaveBeenCalled();

    await new Promise(resolve => setTimeout(resolve, 60));
    jest.useFakeTimers();
  });
});
