import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { LAYOUT } from '@/constants/layout';
import { useMotionStyle } from '@/hooks/animations/useMotionStyle';
import { isAudioPlaying } from '@/hooks/audio/articleAudioStatus';
import { useAudioSelector } from '@/hooks/audio/useAudioSelector';
import { useColors } from '@/hooks/theme/useColors';
import type { ReanimatedCSSAnimationStyle } from '@/types/ui/base.types';
import { withOpacity } from '@/utils/colorUtils';

const BAR_WIDTH = 3;
const LEVELS_HEIGHT = LAYOUT.SPACING.LARGE;
/** Enough page over the cover for the bars to read on any picture. */
const VEIL_OPACITY = 0.64;

/** Where each bar rests, and how long it takes to reach the top from its low. */
const BARS = [
  { rest: 0.45, low: 0.3, duration: 420 },
  { rest: 0.8, low: 0.45, duration: 560 },
  { rest: 0.6, low: 0.25, duration: 480 },
] as const;

const BAR_STYLES = BARS.map(({ rest, low, duration }) => ({
  rest: { transform: [{ scaleY: rest }] },
  moving: {
    animationName: {
      from: { transform: [{ scaleY: low }] },
      to: { transform: [{ scaleY: 1 }] },
    },
    animationDuration: duration,
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  } satisfies ReanimatedCSSAnimationStyle,
}));

/**
 * Three bars over the cover of the text the player is on. They move while sound
 * plays and rest while it is paused.
 *
 * It reads playback itself, so starting and pausing re-renders these bars and
 * not the list around them. Decorative: the row's own selected state is what a
 * screen reader hears.
 */
export function NowPlayingLevels() {
  const colors = useColors();
  const playing = useAudioSelector(isAudioPlaying);
  const canMove = useMotionStyle(true, false);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.veil, { backgroundColor: withOpacity(colors.background, VEIL_OPACITY) }]}
    >
      {BAR_STYLES.map(({ rest, moving }, index) => (
        <Animated.View
          key={BARS[index]?.duration}
          style={[
            styles.bar,
            { backgroundColor: colors.live },
            rest,
            playing && canMove ? moving : null,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  veil: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    flexDirection: 'row',
    gap: BAR_WIDTH,
    justifyContent: 'center',
  },
  bar: {
    borderRadius: BAR_WIDTH / 2,
    height: LEVELS_HEIGHT,
    transformOrigin: 'bottom',
    width: BAR_WIDTH,
  },
});
