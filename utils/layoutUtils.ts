import type { PressableAndroidRippleConfig } from 'react-native';

import {
  EXPANDED_WINDOW_WIDTH,
  TOPIC_GRID_MIN_COLUMN_WIDTH,
  INLINE_VALUE_MIN_WIDTH,
  LAYOUT,
  MIN_TOUCH_TARGET,
} from '@/constants/layout';
import type { ThemeColors } from '@/types/ui/theme.types';

/**
 * Ripple size map for consistent Android ripple sizing
 */
const RIPPLE_SIZE_MAP = {
  small: MIN_TOUCH_TARGET.SMALL,
  medium: MIN_TOUCH_TARGET.MEDIUM,
  large: MIN_TOUCH_TARGET.LARGE,
} as const;

/**
 * Creates consistent Android ripple configuration
 * @param colors - Theme colors object
 * @param size - Radius for a round control, or 'bounded' for a surface: the
 *   ripple then fills the view instead of stopping at a touch-target circle
 * @param foreground - Draw the ripple ABOVE the content rather than behind it.
 *   Needed by surfaces that paint their own opaque background (cards), which
 *   would otherwise hide a background ripple entirely.
 * @returns Android ripple configuration
 */
export const createAndroidRipple = (
  colors: ThemeColors,
  size: 'small' | 'medium' | 'large' | 'bounded' = 'medium',
  foreground = false,
): PressableAndroidRippleConfig => ({
  color: colors.navigationRipple,
  ...(size !== 'bounded' && { radius: RIPPLE_SIZE_MAP[size] / 2 }),
  foreground,
});

/** Size rails for multiple visible cards in an expanded window. */
export function exploreRailBasis(width: number): number {
  return width >= EXPANDED_WINDOW_WIDTH ? EXPANDED_WINDOW_WIDTH * 0.75 : width;
}

/** The topic index is one column on a phone and two where both keep a full line. */
export function topicColumnCount(width: number, fontScale: number): number {
  const gap = LAYOUT.SPACING.XXLARGE;
  const available = width - 2 * LAYOUT.SCREEN_HORIZONTAL_PADDING;
  const fitting = Math.floor((available + gap) / (TOPIC_GRID_MIN_COLUMN_WIDTH * fontScale + gap));
  return Math.max(1, Math.min(width >= EXPANDED_WINDOW_WIDTH ? 2 : 1, fitting));
}

export function fitsPracticePair(width: number, fontScale: number): boolean {
  return (
    width >= EXPANDED_WINDOW_WIDTH &&
    width - 2 * LAYOUT.SCREEN_HORIZONTAL_PADDING - LAYOUT.SPACING.SMALL >=
      2 * INLINE_VALUE_MIN_WIDTH * fontScale
  );
}
