import type { NativeStackNavigationOptions } from 'expo-router';
import { Platform } from 'react-native';

import { FONTS } from '@/constants/fonts';
import { LAYOUT } from '@/constants/layout';

/** Keep native titles, back menus and platform transitions for stack pages.
 * Only routes that explicitly request modal presentation get modal defaults. */
export function createNavigationOptions(
  colors: { background: string; text: string },
  options: NativeStackNavigationOptions = {},
): NativeStackNavigationOptions {
  const modal = options.presentation === 'modal' || options.presentation === 'fullScreenModal';
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.text,
    headerTitleStyle: { fontFamily: FONTS.ENGLISH_SEMIBOLD },
    headerBackButtonDisplayMode: 'minimal',
    headerShadowVisible: false,
    ...(Platform.OS === 'ios' && { scrollEdgeEffects: { top: 'soft' } }),
    ...(modal && {
      headerBackVisible: false,
      contentStyle: { backgroundColor: colors.background },
      ...(Platform.OS === 'android' && { animation: 'slide_from_bottom' }),
    }),
    ...options,
  };
}

/**
 * A bottom form sheet.
 *
 * Five screens declared this same block by hand and four of them were
 * byte-identical; only `sheetAllowedDetents` ever differed.
 *
 * `'fitToContents'` measures the screen's content wrapper and re-measures it
 * whenever the content height changes, so an async chart resizes the sheet
 * instead of being clipped by a guessed fraction. Content must therefore stay
 * measurable — no `flex: 1` child (nothing to measure) and no ScrollView (which
 * iOS resizes to the whole screen view, see `SheetScreen`). A sheet whose
 * content cannot fit, such as a long list, must pass explicit detents instead.
 *
 * `contentStyle` carries the sheet background rather than the content view, and
 * is NOT optional: with `fitToContents` and a hidden header iOS leaves a bottom
 * safe-area inset below the content wrapper (react-native-screens#3203), and
 * only the Screen can paint it — react-native-screens lifts this
 * `backgroundColor` onto it for exactly that reason. Painting `elevation1`
 * further in left that band on Expo Router's injected theme `background`: the
 * gap at the bottom.
 */
export function createSheetOptions(
  colors: { elevation1: string },
  sheetAllowedDetents: NativeStackNavigationOptions['sheetAllowedDetents'] = 'fitToContents',
): NativeStackNavigationOptions {
  return {
    presentation: 'formSheet',
    sheetAllowedDetents,
    contentStyle: { backgroundColor: colors.elevation1 },
    sheetGrabberVisible: true,
    sheetCornerRadius: LAYOUT.BORDER_RADIUS.SHEET,
    headerShown: false,
  };
}
