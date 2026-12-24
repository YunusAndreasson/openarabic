import { GlyphButton } from '@/components/ui/GlyphButton';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { Ref } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { TextInputInstance, TextInputProps } from 'react-native';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { FONTS } from '@/constants/fonts';
import { LAYOUT, LETTER_SPACING } from '@/constants/layout';
import { useBoldText } from '@/hooks/theme/useBoldText';
import { useColors } from '@/hooks/theme/useColors';
import type { ThemeColors } from '@/types/ui/theme.types';
import { controlOutline, isInkTint, withOpacity } from '@/utils/colorUtils';

/**
 * A focused field's ring, drawn as an outline outside the 1pt border. Together
 * they make the FOCUSED weight. It used to be the border itself growing from 1
 * to 2pt, which moved the text, the icons and the placeholder 1pt inwards
 * every time the field gained or lost focus; an outline takes no layout.
 */
const FOCUS_RING_WIDTH = LAYOUT.INPUT.BORDER_WIDTH.FOCUSED - LAYOUT.INPUT.BORDER_WIDTH.DEFAULT;

/** Tint in the highlight behind selected text, where the tint is the text's own ink. */
const INK_SELECTION_OPACITY = 0.28;

/**
 * Android paints `selectionColor` behind the text as given, so an ink tint would
 * hide the words it selects. The caret and handles keep it whole. iOS thins the
 * highlight itself.
 */
const getSelectionColors = (
  colors: ThemeColors,
): Pick<TextInputProps, 'cursorColor' | 'selectionColor' | 'selectionHandleColor'> =>
  Platform.OS === 'android' && isInkTint(colors)
    ? {
        cursorColor: colors.tint,
        selectionColor: withOpacity(colors.tint, INK_SELECTION_OPACITY),
        selectionHandleColor: colors.tint,
      }
    : { selectionColor: colors.tint };

interface ThemedInputBaseProps extends TextInputProps {
  icon?: IconName;
  error?: string;
  hint?: string;
  onRightIconPress?: () => void;
  style?: TextInputProps['style'];
  ref?: Ref<TextInputInstance>;
}

/** A right icon is a button with no text, so it comes with what it does. */
type ThemedInputProps = ThemedInputBaseProps &
  (
    | { rightIcon?: undefined; rightIconAccessibilityLabel?: undefined }
    | {
        rightIcon: IconName;
        /** What the right icon does, for screen readers — it has no text to fall back on. */
        rightIconAccessibilityLabel: string;
      }
  );

export function ThemedInput({
  icon,
  rightIcon,
  rightIconAccessibilityLabel,
  onRightIconPress,
  style,
  onFocus,
  onBlur,
  error,
  hint,
  multiline = false,
  ref,
  ...props
}: ThemedInputProps) {
  const colors = useColors();
  const isBoldText = useBoldText();
  const [isFocused, setIsFocused] = useState(false);

  // At rest the border is neutral; focus brings in the tint, an error the error
  // hue. The ring says it alone: the icons and the text stay neutral, so the
  // field reads as one control in one state rather than four tinted parts.
  const containerStyles = useMemo(() => {
    const ringColor = error ? colors.error : isFocused ? colors.tint : controlOutline(colors.text);
    return [
      styles.container,
      multiline && styles.containerMultiline,
      { backgroundColor: colors.elevation1, borderColor: ringColor },
      isFocused && { outlineColor: ringColor, outlineWidth: FOCUS_RING_WIDTH },
    ];
  }, [colors.elevation1, colors.error, colors.text, colors.tint, error, isFocused, multiline]);

  const inputStyle = useMemo(
    () => [
      styles.input,
      isBoldText && styles.inputBoldText,
      multiline && styles.inputMultiline,
      { color: colors.text },
      style,
    ],
    [colors.text, isBoldText, multiline, style],
  );

  const handleFocus = useCallback(
    (e: Parameters<NonNullable<TextInputProps['onFocus']>>[0]) => {
      setIsFocused(true);
      onFocus?.(e);
    },
    [onFocus],
  );

  const handleBlur = useCallback(
    (e: Parameters<NonNullable<TextInputProps['onBlur']>>[0]) => {
      setIsFocused(false);
      onBlur?.(e);
    },
    [onBlur],
  );

  return (
    <View style={styles.wrapper}>
      <View style={containerStyles}>
        {icon ? (
          <Icon
            color={colors.textTertiary}
            name={icon}
            size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            style={styles.leftIcon}
          />
        ) : null}
        {/* The defaults suit the single-line fields this mostly draws — an email,
            a password, a confirmation word. A multiline field is prose, so it
            gets the platform's sentence-case and autocorrect back. */}
        <TextInput
          ref={ref}
          autoCapitalize={multiline ? 'sentences' : 'none'}
          autoCorrect={multiline}
          multiline={multiline}
          placeholderTextColor={colors.textTertiary}
          {...getSelectionColors(colors)}
          style={inputStyle}
          textAlignVertical={multiline ? 'top' : 'center'}
          onBlur={handleBlur}
          onFocus={handleFocus}
          {...props}
        />
        {rightIcon ? (
          <GlyphButton
            accessibilityLabel={rightIconAccessibilityLabel}
            icon={rightIcon}
            size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            style={styles.rightIcon}
            onPress={onRightIconPress}
          />
        ) : null}
      </View>
      {error || hint ? (
        // Announced on change so a screen reader reports a validation failure
        // instead of leaving the field silently rejected.
        <View
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          style={styles.helperTextContainer}
        >
          <ThemedText colorName={error ? 'error' : 'secondaryText'} type="caption">
            {error || hint}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

ThemedInput.displayName = 'ThemedInput';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    borderWidth: LAYOUT.INPUT.BORDER_WIDTH.DEFAULT,
    flexDirection: 'row',
    minHeight: LAYOUT.INPUT.HEIGHT,
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    width: '100%',
  },
  // A text area: it opens at MULTILINE_MIN_HEIGHT, grows with its text to
  // MULTILINE_HEIGHT, then scrolls inside itself.
  containerMultiline: {
    alignItems: 'stretch',
    height: 'auto',
    minHeight: LAYOUT.INPUT.MULTILINE_MIN_HEIGHT,
    maxHeight: LAYOUT.INPUT.MULTILINE_HEIGHT,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },
  // Starts on the field's own text column.
  helperTextContainer: {
    marginLeft: LAYOUT.SPACING.MEDIUM,
    marginTop: LAYOUT.SPACING.TINY,
  },
  input: {
    flex: 1,
    // A TextInput inherits no family, so without this the one place the
    // learner writes was set in SF Pro / Roboto beside Inter everywhere else.
    fontFamily: FONTS.ENGLISH,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.MEDIUM,
    letterSpacing: LETTER_SPACING.BODY,
    // Let the native field grow with system text size. A percentage height
    // inside a fixed-height shell clipped large accessibility text.
    minHeight: LAYOUT.INPUT.HEIGHT - LAYOUT.INPUT.BORDER_WIDTH.DEFAULT * 2,
    // Android insets a TextInput by itself; the shell already does.
    paddingHorizontal: 0,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
    textAlignVertical: 'center',
  },
  inputBoldText: { fontFamily: FONTS.ENGLISH_SEMIBOLD },
  inputMultiline: {
    minHeight: 0,
    paddingVertical: 0,
    textAlignVertical: 'top',
  },
  leftIcon: {
    marginRight: LAYOUT.SPACING.SMALL,
  },
  rightIcon: {
    marginLeft: LAYOUT.SPACING.SMALL,
  },
  wrapper: {
    marginVertical: LAYOUT.SPACING.TINY,
    width: '100%',
  },
});
