import { memo } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { Spinner } from '@/components/ui/Spinner';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useButtonPress } from '@/hooks/ui/useButtonPress';

/** The bar's own title stops growing about here, and the action should not outgrow it. */
const MAX_FONT_SCALE = 1.2;

export interface HeaderTextButtonProps {
  /** The label. It IS the affordance — keep it to one or two words. */
  title: string;
  /** Press handler */
  onPress: () => void;
  /** Swap the label for a spinner while the action is starting up */
  loading?: boolean;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Test ID for testing */
  testID?: string;
}

/**
 * A screen's primary action, as words, in the navigation bar's trailing slot.
 *
 * The text-not-icon choice is the point of this component. An icon in a header
 * is a guess the user has to make; "Play all" and "Start" are the two actions
 * their tabs exist for, so they say so. Both platforms have done this for a
 * decade — UIKit bar button items and Material's text buttons are both labels —
 * which is exactly why it needs no explanation on first sight.
 *
 * Sibling of `TransparentHeaderButton` (the icon form) and deliberately not a
 * `ThemedButton`: a button in native chrome gets no press-scale, because a
 * control that shrinks inside a navigation bar reads as loose. Pressed opacity
 * carries the feedback instead — the same trade
 * `HeaderIconButton` documents.
 *
 * @example
 * <HeaderTextButton title="Play all" onPress={handlePlayAll} />
 */
export const HeaderTextButton = memo<HeaderTextButtonProps>(
  ({ title, onPress, loading = false, disabled = false, testID }) => {
    const isInert = disabled || loading;

    const { handlePress } = useButtonPress({
      onPress,
      disabled: isInert,
      hapticType: 'selection',
    });

    return (
      <Pressable
        accessibilityLabel={title}
        accessibilityRole="button"
        accessibilityState={{ busy: loading, disabled: isInert }}
        disabled={isInert}
        hitSlop={LAYOUT.HIT_SLOP.MEDIUM}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        testID={testID}
        onPress={handlePress}
      >
        {loading ? (
          <Spinner accessibilityLabel={null} size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM} />
        ) : (
          <ThemedText
            colorName={disabled ? 'disabled' : 'tint'}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}
            skipDefaultColor
            type="bodyBold"
          >
            {title}
          </ThemedText>
        )}
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    // A label has no surface to pad against, so this is touch target rather
    // than padding: the text alone is well under the platform's minimum.
    minHeight: MIN_TOUCH_TARGET.MEDIUM,
    paddingHorizontal: LAYOUT.SPACING.SMALL,
    // On Android the label itself meets the gutter, as the header icons do, and
    // the touch padding is on its inner side.
    ...(Platform.OS === 'android' && { paddingStart: LAYOUT.SPACING.XLARGE, paddingEnd: 0 }),
  },
  pressed: LAYOUT.COMMON_STYLES.PRESSED,
});

HeaderTextButton.displayName = 'HeaderTextButton';
