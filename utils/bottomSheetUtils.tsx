import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useBottomSheet } from '@gorhom/bottom-sheet';
import { BlurView } from 'expo-blur';
import { memo, useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useColors } from '@/hooks/theme/useColors';
import { useBlurProps } from '@/hooks/ui/useBlurProps';
import { withOpacity } from '@/utils/colorUtils';

const SCRIM_OPACITY = 0.4;
const IOS_BLUR_OPACITY = 0.4;
const APPEARS_ON_INDEX = 0;
const DISAPPEARS_ON_INDEX = -1;

/**
 * The scrim behind every app-owned sheet, close to the one the system draws
 * behind a native form sheet. A light blur used to stand alone here: Android has
 * no blur, so the page behind barely dimmed and a sheet merged with the cards it
 * covered. iOS keeps the blur on top of the scrim.
 *
 * Only calls close() on tap — parent state sync is handled by the BottomSheet's
 * onClose/onDismiss prop after the close animation completes. This prevents
 * content flash during close animation and avoids redundant re-renders.
 */
const BlurBackdropComponent = ({
  animatedIndex,
  style,
  dismissible = true,
}: BottomSheetBackdropProps & { dismissible?: boolean }) => {
  const { close } = useBottomSheet();
  const colors = useColors();
  const { intensity, tint } = useBlurProps('backdrop');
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
    () => [styles.backdrop, style, animatedOpacity],
    [style, animatedOpacity],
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
      <Animated.View style={containerStyle}>
        <View
          style={[styles.layer, { backgroundColor: withOpacity(colors.shadow, SCRIM_OPACITY) }]}
        />
        {Platform.OS === 'ios' && (
          <BlurView intensity={intensity} tint={tint} style={styles.blur} />
        )}
      </Animated.View>
    </GestureDetector>
  );
};

/**
 * Backdrop component for bottom sheets with blur effect.
 * Use directly as the backdropComponent prop on BottomSheet.
 */
export const BottomSheetBackdrop = memo(BlurBackdropComponent);
export const FixedBottomSheetBackdrop = (props: BottomSheetBackdropProps) => (
  <BlurBackdropComponent {...props} dismissible={false} />
);

const styles = StyleSheet.create({
  backdrop: StyleSheet.absoluteFill,
  layer: StyleSheet.absoluteFill,
  blur: { ...StyleSheet.absoluteFill, opacity: IOS_BLUR_OPACITY },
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
