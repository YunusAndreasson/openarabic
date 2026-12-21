import { Icon } from '@/components/ui/Icon';
import type { JSX } from 'react';
import { useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import type { ColorName } from '@/constants/colors';
import { LAYOUT } from '@/constants/layout';
import { PRESS_ANIMATION_BUTTON, PRESS_ANIMATION_WIDE } from '@/hooks/animations';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import type { ThemedButtonProps } from '@/types/ui/button.types';
import { pressedFill, tonalInk, tonalSurface, withAlpha } from '@/utils/colorUtils';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Keep the label, glyph and touch target together for each button size.
const BUTTON_SIZES = {
  small: {
    textType: 'label',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.SMALL,
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.SMALL,
      paddingHorizontal: LAYOUT.SPACING.MEDIUM,
      paddingVertical: LAYOUT.SPACING.SMALL,
    },
  },
  medium: {
    textType: 'bodyBold',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.MEDIUM,
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.MEDIUM,
      paddingHorizontal: LAYOUT.SPACING.LARGE,
      paddingVertical: LAYOUT.SPACING.MEDIUM,
    },
  },
  large: {
    textType: 'heading3',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.LARGE,
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.LARGE,
      paddingHorizontal: LAYOUT.SPACING.XLARGE,
      paddingVertical: LAYOUT.SPACING.LARGE,
    },
  },
} as const;

/** Wash of the button's own hue under a pressed outlined or ghost label. */
const PRESSED_WASH = 0.12;

export function ThemedButton({
  variant = 'filled', // Most common value - hardcoded
  tone = 'default',
  title,
  icon,
  iconPosition = 'leading',
  loading = false, // Always false when not specified
  style,
  disabled = false, // Always false when not specified
  onPress,
  size = 'medium', // Most common value - hardcoded
  fullWidth = false,
  allowTitleWrap = false,
  shape = 'rounded',
  // Tier 0 of the ladder in utils/haptics: a press is the user asking, so it
  // takes the faintest pattern. `light` is tier 1, an outcome, and as the
  // default it made every plain button outweigh the result it led to. A button
  // that reports an outcome itself can still pass `hapticType="light"`.
  hapticType = 'selection',
  accessibilityRole = 'button',
  accessibilityState,
  onPressIn,
  onPressOut,
  ...props
}: ThemedButtonProps): JSX.Element {
  const colors = useColors();

  const isInert = disabled || loading;
  const [pressed, setPressed] = useState(false);
  const isPressed = pressed && !isInert;

  // Haptics, ripple, press-scale and the repeat-press lock all come from the
  // shared engine — this component used to hand-roll all of them, which is how
  // the app ended up with three different press feels and four different
  // double-tap guards depending on which button you touched.
  //
  // A wide control gets a subtler scale: the same ratio moves a full-width
  // capsule several times further than a hugging button.
  const isWide = fullWidth || shape === 'pill';
  const { handlePress, animatedStyle, handlePressIn, handlePressOut, rippleConfig } =
    useButtonPress({
      onPress,
      disabled: isInert,
      hapticType,
      animationOptions: isWide ? PRESS_ANIMATION_WIDE : PRESS_ANIMATION_BUTTON,
    });

  // The hue the button paints itself with. `tone` is orthogonal to `variant`, so
  // a destructive action can be a quiet ghost or a loud filled button.
  const hue = tone === 'destructive' ? colors.error : colors.tint;
  const onHueColorName: ColorName = tone === 'destructive' ? 'onError' : 'onTint';

  // Single source of truth for text/icon color
  const textColorName: ColorName = isInert
    ? 'disabled'
    : variant === 'filled'
      ? onHueColorName
      : tone === 'destructive'
        ? 'error'
        : 'tint';
  // A tonal fill is part hue, so the hue itself is under AA on it — see `tonalInk`.
  const textColor =
    variant === 'tonal' && !isInert ? tonalInk(hue, colors.text) : colors[textColorName];
  const { textType, iconSize, style: sizeStyle } = BUTTON_SIZES[size];

  const startPress = (event: GestureResponderEvent) => {
    setPressed(true);
    handlePressIn();
    onPressIn?.(event);
  };
  const endPress = (event: GestureResponderEvent) => {
    setPressed(false);
    handlePressOut();
    onPressOut?.(event);
  };

  // Android Material Design 3 ripple config (must be a prop, not style)
  const androidRipple = Platform.OS === 'android' ? rippleConfig : undefined;

  const surfaceStyle = (() => {
    const openFill = isPressed ? withAlpha(hue, PRESSED_WASH) : colors.transparent;
    if (variant === 'ghost') return { backgroundColor: openFill };
    const borderWidth = LAYOUT.BORDER.WIDTH.NORMAL;
    if (variant === 'outlined') {
      return {
        borderWidth,
        borderColor: isInert ? colors.border : hue,
        backgroundColor: openFill,
      };
    }
    if (isInert) {
      return {
        borderWidth,
        backgroundColor: colors.disabledButtonBg,
        borderColor: colors.cardBorder,
      };
    }
    if (variant === 'tonal') {
      return { borderWidth, ...tonalSurface(colors.elevation2, hue, isPressed) };
    }
    const fill = isPressed ? pressedFill(hue, colors.text) : hue;
    return { borderWidth, backgroundColor: fill, borderColor: fill };
  })();

  const buttonStyle = [
    styles.button,
    sizeStyle,
    variant === 'ghost' && styles.buttonGhost,
    shape === 'pill' && styles.buttonPill,
    fullWidth && styles.buttonFullWidth,
    surfaceStyle,
  ];

  const iconContainerStyle = [
    iconPosition === 'trailing' ? styles.iconContainerTrailing : styles.iconContainer,
    size === 'small' && iconPosition === 'leading' && styles.iconContainerSmall,
  ];

  // A spinner takes the icon slot and the label stays put. Replacing the label
  // instead — what the icon-less path used to do — made the button jump between
  // a sized label and a bare spinner on every press.
  const showGlyph = Boolean(icon) || loading;
  const glyph = showGlyph ? (
    <View style={iconContainerStyle}>
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : icon ? (
        <Icon color={textColor} name={icon} size={iconSize} />
      ) : null}
    </View>
  ) : null;

  const labelStyle = allowTitleWrap
    ? [styles.buttonText, styles.wrappingButtonText]
    : styles.buttonText;

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, busy: loading, disabled: isInert }}
      android_ripple={androidRipple}
      disabled={isInert}
      // A 32pt-tall button is under the 44pt minimum; hit slop makes up the rest.
      hitSlop={size === 'small' ? LAYOUT.HIT_SLOP.SMALL : undefined}
      style={[buttonStyle, animatedStyle, style]}
      onPress={handlePress}
      onPressIn={startPress}
      onPressOut={endPress}
      {...props}
    >
      <View style={styles.innerContainer}>
        {iconPosition === 'leading' ? glyph : null}

        <ThemedText
          skipDefaultColor
          numberOfLines={allowTitleWrap ? undefined : 1}
          style={[labelStyle, { color: textColor }]}
          type={textType}
        >
          {title}
        </ThemedText>

        {iconPosition === 'trailing' ? glyph : null}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
    overflow: 'hidden',
  },
  // Ghost buttons keep their size's touch target with tighter insets.
  buttonGhost: {
    paddingHorizontal: LAYOUT.SPACING.SMALL,
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
  // The iOS 26 / M3 Expressive shape for a standalone prominent CTA. Scoped to
  // an opt-in so ordinary buttons keep the app radius — and so a row of peers
  // can't end up mixing a pill with a rounded rect, which reads as two
  // unrelated controls rather than one control's louder and quieter states.
  buttonPill: {
    borderRadius: LAYOUT.BORDER_RADIUS.PILL,
  },
  buttonFullWidth: {
    alignSelf: 'stretch',
  },
  buttonText: {
    textAlign: 'center',
  },
  wrappingButtonText: {
    flexShrink: 1,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: LAYOUT.SPACING.SMALL,
  },
  iconContainerTrailing: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: LAYOUT.SPACING.SMALL,
  },
  iconContainerSmall: {
    marginRight: LAYOUT.SPACING.TINY,
  },
  innerContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
});

ThemedButton.displayName = 'ThemedButton';
