import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useBottomSheet } from '@gorhom/bottom-sheet';
import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useColors } from '@/hooks/theme/useColors';
import { withOpacity } from '@/utils/colorUtils';

const SCRIM_OPACITY = 0.4;
const APPEARS_ON_INDEX = 0;
const DISAPPEARS_ON_INDEX = -1;

/**
 * The scrim behind every app-owned sheet, close to the one the system draws
 * behind a native form sheet: a plain dim, with no blur. A blur at partial
 * opacity shows the sharp page through its own blurred copy, which put a glow
 * around every dimmed word on iOS, and Android never had one.
 *
 * Only calls close() on tap — parent state sync is handled by the BottomSheet's
 * onClose/onDismiss prop after the close animation completes. This prevents
 * content flash during close animation and avoids redundant re-renders.
 */
const ScrimBackdrop = ({
  animatedIndex,
  style,
  dismissible = true,
  opacity = SCRIM_OPACITY,
}: BottomSheetBackdropProps & { dismissible?: boolean; opacity?: number }) => {
  const { close } = useBottomSheet();
  const colors = useColors();
  /**
   * Whether the sheet is open far enough for the backdrop to exist at all.
   *
   * Starts closed, and `useAnimatedReaction` only fires when its prepared value
   * *changes* — a sheet that is never opened holds the closed state forever, so
   * whatever this starts as is what it stays as. It used to start open, which is
   * how the article reader shipped unscrollable: `WordDetailsBottomSheet` mounts
   * with `index={-1}` and the backdrop is a full-screen absolutely-positioned
   * sibling above the reader, so a live backdrop over a closed sheet ate every
   * touch on the article until the sheet had been opened once.
   */
  const [isOpen, setIsOpen] = useState(false);

  const handleContainerTouchability = useCallback((shouldDisable: boolean) => {
    setIsOpen(!shouldDisable);
  }, []);

  const tapHandler = useTapGesture({
    onDeactivate: event => {
      'worklet';
      if (dismissible && !event.canceled) scheduleOnRN(close);
    },
  });

  const animatedOpacity = useAnimatedStyle(
    () => ({
      opacity: interpolate(
        animatedIndex.get(),
        [-1, DISAPPEARS_ON_INDEX, APPEARS_ON_INDEX],
        [0, 0, 1],
        Extrapolation.CLAMP,
      ),
    }),
    [animatedIndex],
  );

  // No `!== previous` guard: `useAnimatedReaction` already runs the reaction only
  // when its prepared value changes, so the comparison was redundant in the app
  // and made the open state unreachable under the Reanimated test mock, which
  // passes the prepared value as its own previous.
  useAnimatedReaction(
    () => {
      'worklet';
      return animatedIndex.get() <= DISAPPEARS_ON_INDEX;
    },
    shouldDisable => {
      scheduleOnRN(handleContainerTouchability, shouldDisable);
    },
    [],
  );

  const containerStyle = useMemo(
    () => [
      styles.backdrop,
      { backgroundColor: withOpacity(colors.shadow, opacity) },
      style,
      animatedOpacity,
    ],
    [colors.shadow, opacity, style, animatedOpacity],
  );

  /**
   * Unmounted while closed rather than merely made non-interactive.
   *
   * `pointerEvents="none"` is not enough on Android: it takes the view out of
   * React Native's own hit-testing (so taps fall through), but the surrounding
   * `GestureDetector` registers a native handler with Gesture Handler's root
   * view, which hit-tests the native tree itself. A closed backdrop therefore
   * still swallowed *drags* — the article read as frozen even though tapping a
   * word worked. Rendering nothing is the only state with no native view to
   * intercept anything.
   *
   * Both animations survive: the reaction flips this on at the first frame of
   * the open (so the fade-in starts from the interpolated opacity, which is 0
   * there), and back off only once the index has fully returned to
   * `DISAPPEARS_ON_INDEX`, which is the end of the fade-out.
   */
  if (!isOpen) return null;

  return (
    <GestureDetector gesture={tapHandler}>
      <Animated.View style={containerStyle} />
    </GestureDetector>
  );
};

/**
 * Backdrop component for bottom sheets.
 * Use directly as the backdropComponent prop on BottomSheet.
 */
export const BottomSheetBackdrop = memo(ScrimBackdrop);
export const FixedBottomSheetBackdrop = (props: BottomSheetBackdropProps) => (
  <ScrimBackdrop {...props} dismissible={false} />
);
/** For a sheet that changes what is behind it: a tap still closes it, and nothing dims. */
export const ClearBottomSheetBackdrop = (props: BottomSheetBackdropProps) => (
  <ScrimBackdrop {...props} opacity={0} />
);

const styles = StyleSheet.create({
  backdrop: StyleSheet.absoluteFill,
});

/**
 * Common props shared across inline BottomSheet instances. The height cap
 * (`SHEET_MAX_HEIGHT_RATIO`) is applied where the sheet renders, against the
 * live window height.
 */
export const COMMON_BOTTOM_SHEET_PROPS = {
  enablePanDownToClose: true,
  enableOverDrag: false,
  activeOffsetY: [-10, 10] as [number, number],
} as const;

/** A dynamically sized sheet never grows past this share of the window's height. */
export const SHEET_MAX_HEIGHT_RATIO = 0.85;

/** A sheet that answers one question leaves the page it was asked from in view. */
const SHEET_MEDIUM_HEIGHT_RATIO = 0.6;
/** What such an answer needs at the default text size: a word, its parts, its actions, a note. */
const SHEET_MEDIUM_MIN_HEIGHT = 540;

/**
 * The heights a `medium` sheet stops at: the answer first, then as far as a sheet
 * goes. One stop where the answer already needs nearly all of it, on a small
 * phone or with large text.
 */
export function getMediumSnapPoints(windowHeight: number, fontScale: number): string[] {
  const medium = Math.max(
    SHEET_MEDIUM_HEIGHT_RATIO,
    (SHEET_MEDIUM_MIN_HEIGHT * fontScale) / windowHeight,
  );
  const stops = medium < SHEET_MAX_HEIGHT_RATIO - 0.1 ? [medium] : [];
  return [...stops, SHEET_MAX_HEIGHT_RATIO].map(ratio => `${Math.round(ratio * 100)}%`);
}
