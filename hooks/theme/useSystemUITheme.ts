import * as SystemUI from 'expo-system-ui';
import { useEffect, useLayoutEffect } from 'react';
import { Appearance, Platform } from 'react-native';

import { useColors } from '@/hooks/theme/useColors';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { handleError } from '@/utils/errorHandling';

/**
 * Gives the Android activity the app's appearance back before the system draws
 * something in its accent.
 *
 * The app's first network request opens the WebView cookie store, and loading
 * WebView resets the activity to the phone's own setting. On a phone set to
 * Light that left Dark's search cursor in Light's green. AppCompat ignores a
 * mode it already holds, so the mode is let go of first.
 */
export function useAndroidAccentRefresh(): void {
  const colorScheme = useNativeColorScheme();

  useLayoutEffect(() => {
    if (Platform.OS !== 'android') return;
    Appearance.setColorScheme('unspecified');
    Appearance.setColorScheme(colorScheme);
  }, [colorScheme]);
}

/**
 * Centralized system UI theme management
 *
 * - Native appearance, both platforms: what the system draws for the app — alerts,
 *   the keyboard, text selection — follows the phone's setting unless told
 *   otherwise, so Dark on a phone set to Light confirmed in a bright white box.
 * - Root background, iOS only: the API is not supported in Android's edge-to-edge mode.
 */
export function useSystemUITheme(): void {
  const colors = useColors();
  const colorScheme = useNativeColorScheme();

  useEffect(() => {
    Appearance.setColorScheme(colorScheme);
  }, [colorScheme]);

  useEffect(() => {
    // Skip on Android - setBackgroundColorAsync not supported with edge-to-edge mode
    if (Platform.OS === 'android') return;

    const updateSystemUI = async () => {
      try {
        // Set root background to match app theme (iOS only)
        // This ensures smooth transitions between app and system
        await SystemUI.setBackgroundColorAsync(colors.background);
      } catch (error) {
        // Silently handle system UI errors - not critical for app functionality
        void handleError(error, { showToast: false, captureSentry: false });
      }
    };

    void updateSystemUI();
  }, [colors.background]);
}
