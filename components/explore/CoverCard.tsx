import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { EnhancedImage } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { PRESS_ANIMATION_WIDE } from '@/hooks/animations';
import { useCoverFrame } from '@/hooks/explore/useCoverFrame';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import type { EnhancedImageProps } from '@/types/ui/image.types';
import { pressedWash } from '@/utils/colorUtils';
import type { CoverFrame } from '@/utils/coverFrame';

interface CoverCardProps {
  imageUrl: string | number;
  recyclingKey: string;
  priority?: EnhancedImageProps['priority'];
  /** The cover's shape: its aspect ratio and corner radius. */
  coverStyle: StyleProp<ViewStyle>;
  /** The text under the cover, set on the page. */
  children: ReactNode;
  /** Handed the cover's place on the screen, for the reader to open from. */
  onPress: (coverFrom: CoverFrame | undefined) => void;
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
  priority,
  coverStyle,
  children,
  onPress,
  onPressIn,
  testID,
}: CoverCardProps) {
  const colors = useColors();
  const [pressed, setPressed] = useState(false);
  const radius = Number(StyleSheet.flatten(coverStyle)?.borderRadius ?? 0);
  const { coverRef, measureCover, getCoverFrame } = useCoverFrame(radius);
  const { handlePress, handlePressIn, handlePressOut, animatedStyle } = useButtonPress({
    onPress: () => onPress(getCoverFrame()),
    animationOptions: PRESS_ANIMATION_WIDE,
  });

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="button"
        testID={testID}
        onPress={handlePress}
        onPressIn={() => {
          measureCover();
          setPressed(true);
          onPressIn?.();
          handlePressIn();
        }}
        onPressOut={() => {
          setPressed(false);
          handlePressOut();
        }}
      >
        <View ref={coverRef} style={[styles.cover, coverStyle]}>
          <EnhancedImage
            priority={priority}
            style={styles.image}
            source={imageUrl}
            recyclingKey={recyclingKey}
            transition={TIMING_CONSTANTS.TRANSITION_DELAY}
          />
          {pressed && (
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: pressedWash(colors.text) }]}
            />
          )}
        </View>
        {children}
      </Pressable>
    </Animated.View>
  );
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
});
