import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import type { ThemeColors } from '@/types/ui/theme.types';
import { withOpacity } from '@/utils/colorUtils';

const STATIC_STYLES = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: LAYOUT.Z_INDEX.HEADER,
  },
});

/** How far ahead of the band it starts fading in, in px. */
const FADE_DISTANCE = 80;

/** The soft edge under the buttons, where text fades out rather than being cut. */
const SOFT_EDGE = LAYOUT.SPACING.LARGE + LAYOUT.SPACING.SMALL;

interface HeaderScrimProps {
  colors: ThemeColors;
  /** Live scroll offset of the article list. */
  scrollY: SharedValue<number>;
  /** Distance from the top of the list to the page's first line. */
  pageTop: number;
}

/**
 * The page behind the status bar and the floating buttons, once the photograph
 * is gone. Without it body text scrolls straight under the close icon
 * ("All✕h bless him").
 *
 * Solid behind the buttons and soft only below them, as the system's own headers
 * are: a hard edge sliced lines and cards in half. It sits above the scrolling
 * content and below the buttons (Z_INDEX.HEADER < OVERLAY).
 */
const HeaderScrimInternal = memo<HeaderScrimProps>(({ colors, scrollY, pageTop }) => {
  const insets = useSafeAreaInsets();

  // Must track FloatingActionButtons exactly — this band exists to keep those
  // icons legible, so a different top leaves it covering the wrong strip.
  // See the note there on why iOS no longer hardcodes an offset: the reader is a
  // full-screen modal now, not a pageSheet inset below the status bar.
  const buttonTop = insets.top;
  const solidHeight = buttonTop + MIN_TOUCH_TARGET.MEDIUM;

  // The page reaches the band when it has covered all but this much. Fade in just
  // before that, while there is only the light above the photograph to cover.
  const opacityStyle = useAnimatedStyle(() => {
    const end = Math.max(1, pageTop - solidHeight);
    return {
      opacity: interpolate(
        scrollY.get(),
        [Math.max(0, end - FADE_DISTANCE), end],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });

  const bandStyle = useMemo(
    () => [
      STATIC_STYLES.container,
      {
        height: solidHeight + SOFT_EDGE,
        backgroundImage: `linear-gradient(to bottom, ${colors.background} ${solidHeight}px, ${withOpacity(colors.background, 0)} 100%)`,
      },
    ],
    [solidHeight, colors.background],
  );

  return <Animated.View style={[bandStyle, opacityStyle]} pointerEvents="none" />;
});

HeaderScrimInternal.displayName = 'HeaderScrim';

export const HeaderScrim = HeaderScrimInternal;
