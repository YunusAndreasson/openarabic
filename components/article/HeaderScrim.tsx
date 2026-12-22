import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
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

/** How far ahead of the band the opaque layer starts fading in, in px. */
const OPAQUE_FADE_DISTANCE = 80;

/** The soft edge under the buttons, where text fades out rather than being cut. */
const SOFT_EDGE = LAYOUT.SPACING.LARGE + LAYOUT.SPACING.SMALL;

interface HeaderScrimProps {
  colors: ThemeColors;
  /** Live scroll offset of the article list. */
  scrollY: SharedValue<number>;
  /** Distance from the top of the list to the first line of the headline. */
  headerHeight: number;
}

/**
 * Persistent (non-parallaxing) backdrop behind the status bar and the floating
 * close/listen/playlist buttons. ParallaxHeader's own gradient fades to
 * opacity 0 once content scrolls past the hero (by design — otherwise the
 * hero would sit on top of body text), which leaves the button row with
 * nothing behind it for the rest of the article. This sits above the scrolling
 * content and below the buttons (Z_INDEX.HEADER < OVERLAY).
 *
 * It has two layers, because the band has two jobs on either side of the hero:
 *
 * - Over the hero, a gradient — the photo has to stay visible, and a gradient
 *   is the standard way to keep white icons legible on an arbitrary image.
 * - Past the hero, a solid fill in the list's own background colour. A gradient
 *   cannot do this job: body text read straight through it and collided with
 *   the close icon ("All✕h bless him"). Text now scrolls out of sight under a
 *   band that is opaque behind the buttons and softens only below them, as the
 *   system's own headers do: a hard edge sliced lines and cards in half.
 *
 * The gradient is the platform's own (`backgroundImage`), not a Skia canvas: it
 * never changes once drawn, and a canvas is a GPU surface of its own for it.
 */
const HeaderScrimInternal = memo<HeaderScrimProps>(({ colors, scrollY, headerHeight }) => {
  const insets = useSafeAreaInsets();

  // Must track FloatingActionButtons exactly — this band exists to keep those
  // icons legible, so a different top leaves the scrim covering the wrong strip.
  // See the note there on why iOS no longer hardcodes an offset: the reader is a
  // full-screen modal now, not a pageSheet inset below the status bar.
  const buttonTop = insets.top;
  const solidHeight = buttonTop + MIN_TOUCH_TARGET.MEDIUM;
  const scrimHeight = solidHeight + LAYOUT.SPACING.LARGE;

  const gradientLayerStyle = useMemo(() => {
    const base = colors.gradientOverlay;
    const stops = [
      withOpacity(base, 0.85),
      withOpacity(base, 0.6),
      withOpacity(base, 0.25),
      // Not the `transparent` keyword: that is rgba(0,0,0,0), so the tail would
      // fade through black rather than towards `base`. React Native only patches
      // a transparent stop on iOS (and Skia, which drew this before, never did).
      withOpacity(base, 0),
    ];
    return [
      STATIC_STYLES.container,
      { height: scrimHeight, backgroundImage: `linear-gradient(to bottom, ${stops.join(', ')})` },
    ];
  }, [colors.gradientOverlay, scrimHeight]);

  // Body content reaches the band once the hero has scrolled past all but
  // `scrimHeight` of itself. Fade the solid layer in just before that, so the
  // change lands while the hero still covers the band rather than on top of
  // the first line of text.
  const opaqueStyle = useAnimatedStyle(() => {
    const fadeEnd = Math.max(1, headerHeight - scrimHeight);
    const fadeStart = Math.max(0, fadeEnd - OPAQUE_FADE_DISTANCE);
    return {
      opacity: interpolate(scrollY.get(), [fadeStart, fadeEnd], [0, 1], Extrapolation.CLAMP),
    };
  });

  const opaqueLayerStyle = useMemo(
    () => [
      STATIC_STYLES.container,
      {
        height: solidHeight + SOFT_EDGE,
        backgroundImage: `linear-gradient(to bottom, ${colors.background} ${solidHeight}px, ${withOpacity(colors.background, 0)} 100%)`,
      },
    ],
    [solidHeight, colors.background],
  );

  return (
    <>
      <Animated.View style={[opaqueLayerStyle, opaqueStyle]} pointerEvents="none" />
      <View style={gradientLayerStyle} pointerEvents="none" />
    </>
  );
});

HeaderScrimInternal.displayName = 'HeaderScrim';

export const HeaderScrim = HeaderScrimInternal;
