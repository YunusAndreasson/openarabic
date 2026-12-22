import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import type { JSX } from 'react';
import { useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import type { ColorName } from '@/constants/colors';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { PRESS_ANIMATION_BUTTON, PRESS_ANIMATION_WIDE } from '@/hooks/animations';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import type { ThemedButtonProps } from '@/types/ui/button.types';
import {
  controlOutline,
  disabledFill,
  pressedFill,
  tonalInk,
  tonalSurface,
  withAlpha,
} from '@/utils/colorUtils';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** What a 44pt-tall button lacks of Android's 48dp minimum, split over both edges. */
const MEDIUM_SLOP = (MIN_TOUCH_TARGET.MEDIUM - LAYOUT.BUTTON.HEIGHT.MEDIUM) / 2;

// Keep the label, glyph and touch target together for each button size.
const BUTTON_SIZES = {
  small: {
    textType: 'label',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.SMALL,
    // A 32pt-tall button is under both platforms' minimum; slop makes up the rest.
    hitSlop: LAYOUT.HIT_SLOP.SMALL,
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.SMALL,
      paddingHorizontal: LAYOUT.SPACING.MEDIUM,
      paddingVertical: LAYOUT.SPACING.SMALL,
    },
  },
  medium: {
    textType: 'bodyBold',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.MEDIUM,
    hitSlop: { bottom: MEDIUM_SLOP, top: MEDIUM_SLOP },
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.MEDIUM,
      paddingHorizontal: LAYOUT.SPACING.LARGE,
      paddingVertical: LAYOUT.SPACING.MEDIUM,
    },
  },
  large: {
    textType: 'heading3',
    iconSize: LAYOUT.BUTTON.ICON_SIZE.LARGE,
    hitSlop: undefined,
    style: {
      minHeight: LAYOUT.BUTTON.HEIGHT.LARGE,
      paddingHorizontal: LAYOUT.SPACING.XLARGE,
      paddingVertical: LAYOUT.SPACING.LARGE,
    },
  },
} as const;

/** Past this width a button takes the wide press-scale. */
const WIDE_FROM = 200;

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

  // Haptics, press-scale and the repeat-press lock all come from the
  // shared engine — this component used to hand-roll all of them, which is how
  // the app ended up with three different press feels and four different
  // double-tap guards depending on which button you touched.
  //
  // A wide control gets a subtler scale: the same ratio moves a full-width
  // capsule several times further than a hugging button. Measured, because a
  // parent can stretch a button that never asked for `fullWidth`.
  //
  // No Android ripple: the fill already answers, and a ripple masks to the view's
  // rectangle, so it painted square corners behind the rounded ones.
  const [stretched, setStretched] = useState(false);
  const isWide = fullWidth || shape === 'pill' || stretched;
  const { handlePress, animatedStyle, handlePressIn, handlePressOut } = useButtonPress({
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
  // Only an unavailable button greys out. A busy one keeps its own colours: it is
  // doing what was asked, not refusing to.
  const textColorName: ColorName = disabled
    ? 'disabled'
    : variant === 'filled'
      ? onHueColorName
      : tone === 'destructive'
        ? 'error'
        : variant === 'outlined'
          ? 'text'
          : 'tint';
  // A tonal fill is part hue, so the hue itself is under AA on it — see `tonalInk`.
  const textColor =
    variant === 'tonal' && !disabled ? tonalInk(hue, colors.text) : colors[textColorName];
  const { textType, iconSize, hitSlop, style: sizeStyle } = BUTTON_SIZES[size];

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

  const surfaceStyle = (() => {
    const openFill = isPressed ? withAlpha(hue, PRESSED_WASH) : colors.transparent;
    if (variant === 'ghost') return { backgroundColor: openFill };
    const borderWidth = LAYOUT.BORDER.WIDTH.NORMAL;
    if (variant === 'outlined') {
      return {
        borderWidth,
        borderColor: controlOutline(colors.text),
        backgroundColor: isPressed ? withAlpha(colors[textColorName], PRESSED_WASH) : openFill,
      };
    }
    if (disabled) {
      return {
        borderWidth,
        backgroundColor: disabledFill(colors.text),
        borderColor: colors.transparent,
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
    fullWidth && size === 'small' && styles.buttonFullWidthSmall,
    surfaceStyle,
  ];

  const iconContainerStyle = [
    iconPosition === 'trailing' ? styles.iconContainerTrailing : styles.iconContainer,
    size === 'small' && iconPosition === 'leading' && styles.iconContainerSmall,
  ];

  const glyph = icon ? (
    <View style={iconContainerStyle}>
      <Icon color={textColor} name={icon} size={iconSize} />
    </View>
  ) : null;

  const labelStyle = allowTitleWrap
    ? [styles.buttonText, styles.wrappingButtonText]
    : styles.buttonText;

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, busy: loading, disabled: isInert }}
      // Hidden text is dropped from the name a screen reader derives.
      accessibilityLabel={loading ? title : undefined}
      disabled={isInert}
      hitSlop={hitSlop}
      style={[buttonStyle, animatedStyle, style]}
      onLayout={({ nativeEvent }) => setStretched(nativeEvent.layout.width > WIDE_FROM)}
      onPress={handlePress}
      onPressIn={startPress}
      onPressOut={endPress}
      {...props}
    >
      {/* While it works, the content keeps its space under a centred spinner, so
          the button never changes width between idle and busy. */}
      <View style={[styles.innerContainer, loading && styles.contentBusy]}>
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
      {loading ? (
        <View style={styles.spinner}>
          <Spinner accessibilityLabel={null} color={textColor} size={iconSize} />
        </View>
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    justifyContent: 'center',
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
  // A button that spans the page takes the taller line; hugging ones stay at 44.
  buttonFullWidth: {
    alignSelf: 'stretch',
    minHeight: LAYOUT.BUTTON.HEIGHT.LARGE,
  },
  buttonFullWidthSmall: {
    minHeight: LAYOUT.BUTTON.HEIGHT.MEDIUM,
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
  contentBusy: {
    opacity: 0,
  },
  spinner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerContainer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
});

ThemedButton.displayName = 'ThemedButton';
