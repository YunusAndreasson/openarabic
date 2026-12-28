import { Icon, type IconName } from '@/components/ui/Icon';
import { memo, useMemo } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { TIMING_CONSTANTS } from '@/constants/animation';
import {
  ICON_BUTTON_SIZES,
  IOS_HEADER_CONTAINER,
  type IconButtonSize,
} from '@/constants/iconButton';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';

export interface HeaderIconButtonProps {
  /** Icon name (see constants/icons.ts) */
  icon: IconName;
  /**
   * What the button does, for screen readers.
   *
   * This whole family is icon-only, so without a label a screen reader
   * announces nothing usable. It had no such prop at all until now, which is
   * why every header button in the app was silent.
   */
  accessibilityLabel: string;
  /** Press handler */
  onPress: () => void;
  /** Long press handler */
  onLongPress?: () => void;
  /** Button size - determines width, height, and icon size */
  size?: IconButtonSize;
  /** Which side of the bar it sits on; the glyph lines up with that gutter. */
  edge?: 'leading' | 'trailing';
  /** Icon color - defaults to theme text color */
  iconColor?: string;
  /** Background color - defaults to theme elevation1 */
  backgroundColor?: string;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Test ID for testing */
  testID?: string;
}

/**
 * Reusable circular icon button for headers
 *
 * Provides consistent styling and behavior:
 * - Android ripple effect
 * - Configurable size and colors
 * - Optimized with memoization
 *
 * @example
 * <HeaderIconButton
 *   icon="close"
 *   accessibilityLabel="Close"
 *   onPress={handleClose}
 *   size="medium"
 * />
 */
export const HeaderIconButton = memo<HeaderIconButtonProps>(
  ({
    icon,
    accessibilityLabel,
    onPress,
    onLongPress,
    size = 'medium',
    edge = 'trailing',
    iconColor,
    backgroundColor,
    disabled = false,
    testID,
  }) => {
    const colors = useColors();

    const config = ICON_BUTTON_SIZES[size];

    // No scale animation here on purpose — a header button sits in native
    // chrome, and a chip that shrinks inside a navigation bar reads as loose.
    // It did, however, ship with no press response of ANY kind on iOS, where
    // there is no ripple to fall back on. A pressed-opacity is the inline
    // idiom for a bare glyph, and it costs the Android ripple nothing.
    const { handlePress, rippleConfig } = useButtonPress({
      onPress,
      rippleSize: size === 'small' ? 'small' : undefined,
    });

    // Memoize dynamic button style
    const finalBackgroundColor = backgroundColor ?? colors.elevation1;
    const isTransparent = finalBackgroundColor === colors.transparent;
    // iOS 26 header buttons: use 36pt to match native UIBarButton for circular glass
    const isIOSHeaderButton = Platform.OS === 'ios' && isTransparent;
    const container = isIOSHeaderButton ? IOS_HEADER_CONTAINER : config.container;
    // A bare glyph lines up by its own edge, not its touch target's: the bar cuts
    // off touches outside its slot, so on Android the full-size target stays in
    // the slot and the glyph sits against the screen side of it. iOS centres it
    // in its own glass.
    const isBareOnAndroid = Platform.OS === 'android' && isTransparent;

    const buttonStyle = useMemo(
      () => [
        container,
        {
          backgroundColor: finalBackgroundColor,
          // Use full opacity for transparent buttons (native header icons), otherwise apply hover opacity
          opacity: isTransparent ? LAYOUT.OPACITY.FULL : LAYOUT.OPACITY.HOVER,
        },
        isBareOnAndroid && (edge === 'leading' ? styles.leading : styles.trailing),
      ],
      [container, edge, finalBackgroundColor, isBareOnAndroid, isTransparent],
    );

    const finalIconColor = iconColor ?? colors.text;
    // Use large icon for iOS header buttons - better visibility in 36pt glass
    const iconSize = isIOSHeaderButton ? LAYOUT.BUTTON.ICON_SIZE.LARGE : config.iconSize;

    return (
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        // Centred on the target, a ripple would miss a glyph at its edge. The bare
        // glyph dims instead, as the text actions beside it do.
        android_ripple={isBareOnAndroid ? undefined : rippleConfig}
        delayLongPress={TIMING_CONSTANTS.LONG_PRESS_DELAY}
        disabled={disabled}
        hitSlop={config.hitSlop}
        style={({ pressed }) => [
          buttonStyle,
          pressed && LAYOUT.COMMON_STYLES.PRESSED,
          disabled && LAYOUT.COMMON_STYLES.DISABLED,
        ]}
        testID={testID}
        onLongPress={onLongPress}
        onPress={handlePress}
      >
        <Icon color={finalIconColor} name={icon} size={iconSize} />
      </Pressable>
    );
  },
);

HeaderIconButton.displayName = 'HeaderIconButton';

const styles = StyleSheet.create({
  leading: { alignItems: 'flex-start' },
  trailing: { alignItems: 'flex-end' },
});
