import { useState, type ReactNode } from 'react';
import {
  I18nManager,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { useRailSlot, type RailSlot } from '@/components/common/SnapRail';
import { EnhancedImage } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { PRESS_ANIMATION_WIDE } from '@/hooks/animations';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { pressedWash } from '@/utils/colorUtils';

/** How far a cover travels inside its frame while its card crosses the rail. */
const COVER_DRIFT = LAYOUT.SPACING.MEDIUM;

interface CoverCardProps {
  imageUrl: string | number;
  recyclingKey: string;
  /** The cover's shape: its aspect ratio and corner radius. */
  coverStyle: StyleProp<ViewStyle>;
  /** The text under the cover, set on the page. */
  children: ReactNode;
  /** An independent control over the cover's top corner. */
  action?: ReactNode;
  onPress: () => void;
  /** Fired the moment a press starts — a prefetch hint. */
  onPressIn?: () => void;
  testID?: string;
}

/**
 * A cover with its text under it, on the page itself.
 *
 * No surface: the cover is the object. Boxed, every text on Explore was the
 * same dark slab as a settings row, and the slab's edge was louder than the
 * picture in it. A press gives the whole card way and lights the cover, which
 * is the only part with an edge to light.
 */
export function CoverCard({
  imageUrl,
  recyclingKey,
  coverStyle,
  children,
  action,
  onPress,
  onPressIn,
  testID,
}: CoverCardProps) {
  const colors = useColors();
  const slot = useRailSlot();
  const reduceMotion = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const { handlePress, handlePressIn, handlePressOut, animatedStyle } = useButtonPress({
    onPress,
    animationOptions: PRESS_ANIMATION_WIDE,
  });

  const image = (
    <EnhancedImage
      style={styles.image}
      source={imageUrl}
      recyclingKey={recyclingKey}
      transition={TIMING_CONSTANTS.TRANSITION_DELAY}
    />
  );
  // A right-to-left layout reports the rail's offset from its other end.
  const drifts = slot !== null && !reduceMotion && !I18nManager.isRTL;

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="button"
        testID={testID}
        onPress={handlePress}
        onPressIn={() => {
          setPressed(true);
          onPressIn?.();
          handlePressIn();
        }}
        onPressOut={() => {
          setPressed(false);
          handlePressOut();
        }}
      >
        <View style={[styles.cover, coverStyle]}>
          {drifts ? <DriftingCover slot={slot}>{image}</DriftingCover> : image}
          {pressed && (
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: pressedWash(colors.text) }]}
            />
          )}
        </View>
        {children}
      </Pressable>
      {action && <View style={styles.action}>{action}</View>}
    </Animated.View>
  );
}

/**
 * The cover, held back a little as its card crosses the rail, so the picture
 * reads as sitting behind its frame. At rest it is centred.
 */
function DriftingCover({ slot, children }: { slot: RailSlot; children: ReactNode }) {
  const { offset, start, interval } = slot;
  const style = useAnimatedStyle(() => {
    const away = Math.min(1, Math.max(-1, (start - offset.get()) / interval));
    return { transform: [{ translateX: -away * COVER_DRIFT }] };
  });
  return <Animated.View style={[styles.drift, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  cover: {
    overflow: 'hidden',
    width: '100%',
  },
  image: {
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
    height: '100%',
    width: '100%',
  },
  // Wider than the frame by the drift on each side, so no edge ever shows.
  drift: {
    bottom: 0,
    left: -COVER_DRIFT,
    position: 'absolute',
    right: -COVER_DRIFT,
    top: 0,
  },
  action: {
    end: LAYOUT.SPACING.SMALL,
    position: 'absolute',
    top: LAYOUT.SPACING.SMALL,
  },
});
