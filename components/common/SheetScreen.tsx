import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetGrabber } from '@/components/common/SheetGrabber';
import { LAYOUT } from '@/constants/layout';

interface SheetScreenProps {
  children: ReactNode;
}

/**
 * Container for routes presented via `presentation: 'formSheet'` with
 * `sheetAllowedDetents: 'fitToContents'`. Hugs its children — no `flex: 1`,
 * or the iOS sheet would have no measurable content height to fit to.
 *
 * **Never put a `ScrollView` inside this.** react-native-screens only supports
 * a scroll view that is a *direct* child of the screen (optionally preceded by
 * one non-collapsable header view); it looks for one down the first-subview
 * path and, when it finds a nested one it cannot size properly, falls back to
 * `[scrollView setFrame:screenView.frame]` — the scroll view is yanked to the
 * sheet's top-left corner at full sheet size, so its rows paint over the header
 * and ignore this container's padding. That is what broke every sheet here; see
 * `app/words-to-revisit.tsx` for the shape to use when scrolling is genuinely
 * needed.
 *
 * **The route owns the sheet background, via `contentStyle`, not this view.**
 * With `fitToContents` and `headerShown: false` iOS leaves a bottom safe-area
 * inset below the content wrapper (react-native-screens#3203) — the sheet is
 * taller than what this container paints. No padding here can reach it: the
 * band sits *outside* the wrapper. react-native-screens handles it by lifting
 * `backgroundColor` out of the route's `contentStyle` onto the Screen itself
 * ("we need to extract background color and apply it to Screen due to the safe
 * area inset at the bottom of ScreenContentWrapper" — `ScreenStackItem`), which
 * paints the whole sheet including the band. Expo Router already injects the
 * theme `background` there, so a sheet that painted `elevation1` on this view
 * instead left the band a visibly different colour — the "gap at the bottom".
 *
 * Bottom padding is a fixed `MEDIUM` on iOS — NOT `insets.bottom`. A native form
 * sheet clears the home indicator on its own, and with `fitToContents` the inset
 * described above already supplies that room; adding it there only makes the
 * sheet taller.
 *
 * Android is the other half of that same fact: it has neither the extra inset
 * nor any clearance of its own, so the sheet ends exactly at the screen edge and
 * the system gesture pill is drawn straight over the last line of content.
 * Measured on device — the memory sheet's closing sentence and the due-words
 * caption both had the pill through them. Whichever platform supplies the room,
 * this container makes up the difference.
 */
export function SheetScreen({ children }: SheetScreenProps) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={getSheetContentStyle(bottom)}>
      <SheetGrabber />
      {children}
    </View>
  );
}

/** The same form-sheet insets apply whether the content scrolls or fits. */
export function getSheetContentStyle(bottom: number): StyleProp<ViewStyle> {
  return [
    styles.container,
    Platform.OS === 'android' && { paddingBottom: bottom + SHEET_BOTTOM_PADDING },
  ];
}

const SHEET_BOTTOM_PADDING = LAYOUT.SPACING.MEDIUM;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    // Clears the iOS sheet grabber; Android's arrives with `SheetGrabber`.
    paddingTop: LAYOUT.BOTTOM_SHEET.GRABBER_CLEARANCE,
    paddingBottom: SHEET_BOTTOM_PADDING,
  },
});
