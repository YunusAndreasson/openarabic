import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BREATHE_HALF_PERIOD, breatheStyle } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useMotionStyle } from '@/hooks/animations/useMotionStyle';
import { useColors } from '@/hooks/theme/useColors';
import type { ReanimatedCSSAnimationStyle } from '@/types/ui/base.types';
import { withAlpha } from '@/utils/colorUtils';

interface SpinnerProps {
  /** Diameter. */
  size?: number;
  /** The arc's colour; the track is a wash of it. Defaults to the tint. */
  color?: string;
  /**
   * What the wait is for, announced by the screen reader. Defaults to the
   * generic loading string.
   *
   * Pass `null` where the text beside it already says so, or where the control
   * around it reports itself busy. A second focus stop that says less than the
   * first is noise.
   */
  accessibilityLabel?: string | null;
}

/** Share of the ring's own hue left in the track the arc travels along. */
const TRACK_ALPHA = 0.2;
/** Stroke as a share of the diameter, held between a hairline and a band. */
const STROKE_RATIO = 0.1;
const MIN_STROKE = 2;
const MAX_STROKE = 3;
const REVOLUTION_MS = 800;

/** Hoisted so the prop keeps a stable identity across renders. */
const ACCESSIBILITY_BUSY = { busy: true } as const;

const spinStyle: ReanimatedCSSAnimationStyle = {
  animationName: {
    from: { transform: [{ rotate: '0deg' }] },
    to: { transform: [{ rotate: '360deg' }] },
  },
  animationDuration: REVOLUTION_MS,
  animationIterationCount: 'infinite',
  animationTimingFunction: 'linear',
};

/**
 * Reduce Motion asks for less movement, not for a frozen ring that reads as a
 * component that failed to start. The arc holds still and breathes instead.
 */
const breatheReducedStyle = breatheStyle(
  { opacity: LAYOUT.OPACITY.SUBTLE },
  { opacity: LAYOUT.OPACITY.FULL },
  BREATHE_HALF_PERIOD.LOADER,
);

/**
 * The app's one wait mark: a quarter arc travelling a quiet track. The same
 * drawing serves a page, a status row and the inside of a button.
 */
export function Spinner({
  size = LAYOUT.BUTTON.ICON_SIZE.XLARGE,
  color,
  accessibilityLabel = STRINGS.LOADING_GENERIC,
}: SpinnerProps) {
  const colors = useColors();
  const hue = color ?? colors.tint;
  const announced = accessibilityLabel !== null;
  const motion = useMotionStyle(spinStyle, breatheReducedStyle);
  const ring = {
    borderRadius: size / 2,
    borderWidth: Math.min(MAX_STROKE, Math.max(MIN_STROKE, size * STROKE_RATIO)),
  };

  return (
    <View
      // A View is not an accessibility element unless `accessible` is set, so
      // without it the role, state and label below would all be dropped.
      accessible={announced}
      accessibilityRole={announced ? 'progressbar' : undefined}
      accessibilityState={announced ? ACCESSIBILITY_BUSY : undefined}
      accessibilityLabel={announced ? accessibilityLabel : undefined}
      importantForAccessibility={announced ? 'yes' : 'no-hide-descendants'}
      style={{ width: size, height: size }}
    >
      <View style={[StyleSheet.absoluteFill, ring, { borderColor: withAlpha(hue, TRACK_ALPHA) }]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, ring, styles.arc, { borderTopColor: hue }, motion]}
      />
    </View>
  );
}

Spinner.displayName = 'Spinner';

const styles = StyleSheet.create({
  arc: {
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
