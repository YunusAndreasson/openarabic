import { useMemo } from 'react';
import type { StyleProp, TextProps, TextStyle } from 'react-native';
import { Platform, StyleSheet, Text, useWindowDimensions } from 'react-native';

import type { SolidColorName } from '@/constants/colors';
import { FONTS } from '@/constants/fonts';
import {
  BODY_TEXT_METRICS,
  LAYOUT,
  LETTER_SPACING,
  LINE_HEIGHT_MULTIPLIERS,
  TEXT_STYLES,
  getArabicTextStyle,
  getCompactArabicTextStyle,
} from '@/constants/layout';
import { useBoldText } from '@/hooks/theme/useBoldText';
import { useColors } from '@/hooks/theme/useColors';
import { useDebouncedArabicFontSize } from '@/hooks/theme/useDebouncedArabicFontSize';
import { useAppSelector } from '@/store/hooks';
import { selectArabicFont } from '@/store/settingsSlice';
import type { TextTypeName, ThemedTextProps } from '@/types/ui/text.types';
import type { ThemeColors } from '@/types/ui/theme.types';
import { androidLineHeight } from '@/utils/androidLineHeight';

/**
 * The ink a type takes when the caller names none.
 *
 * Emphasis lives in colour, not in opacity. These three types used to render
 * `text` at 75–90% opacity, plus a theme "boost" of +0.05/+0.08 on top, so the
 * declared values never rendered and the resulting grey was a blend of the ink
 * and whatever surface the text happened to sit on. Each now names the theme
 * ink closest to what that blend produced on the page — `textTertiary` for the
 * 75% caption, `subtitleText` for the 85–90% label and overline — which is a
 * fixed colour with a known contrast (≥4.5:1 on every surface, all themes)
 * rather than a different grey on every background.
 *
 * So `colorName="textTertiary"` on a caption says nothing; leave it off. A
 * caption names an ink only to step up (`secondaryText`) or down
 * (`subtleLabelText`) from its own tier.
 */
const DEFAULT_COLOR_BY_TYPE: Partial<Record<TextTypeName, SolidColorName>> = {
  summary: 'secondaryText',
  caption: 'textTertiary',
  label: 'subtitleText',
  overline: 'subtitleText',
};

/**
 * Enhanced text color function with semantic color support
 * Extracted to module level for performance optimization
 */
const getTextColor = (
  colors: ThemeColors,
  type: TextTypeName,
  colorName?: ThemedTextProps['colorName'],
  skipDefaultColor?: boolean,
): string | undefined => {
  // `SolidColorName` excludes the nested theme keys, so this is a string
  // by construction — the old runtime `typeof color === 'string'` guard silently
  // rendered uncoloured text when someone passed `grammar`.
  if (colorName) return colors[colorName];
  if (skipDefaultColor) return undefined;
  return colors[DEFAULT_COLOR_BY_TYPE[type] ?? 'text'];
};

// Enhanced typography styles with micro-adjustments and semantic relationships
const styles = StyleSheet.create({
  body: {
    fontFamily: FONTS.ENGLISH,
    ...BODY_TEXT_METRICS,
  },
  // Same tracking as `body`: the two differ by weight alone, so a medium
  // title and the regular text beside it share one rhythm.
  bodyBold: {
    fontFamily: FONTS.ENGLISH_MEDIUM,
    ...BODY_TEXT_METRICS,
  },
  // Secondary by colour (`textTertiary` — see DEFAULT_COLOR_BY_TYPE), not opacity.
  summary: {
    fontFamily: FONTS.ENGLISH,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SUMMARY,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SUMMARY * LINE_HEIGHT_MULTIPLIERS.RELAXED,
  },
  caption: {
    fontFamily: FONTS.ENGLISH,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SMALL,
    letterSpacing: LETTER_SPACING.SLIGHT_POSITIVE, // 0.1 - MD3 body-small standard for mixed-case
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.LOOSE,
  },
  display: {
    fontFamily: FONTS.ENGLISH_MEDIUM,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.LEAD,
    letterSpacing: LETTER_SPACING.LEAD,
    // 60. One line of digits: no descenders, and nothing ever wraps under it.
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.LEAD + LAYOUT.SPACING.TINY,
  },
  heading1: {
    fontFamily: FONTS.ENGLISH_SEMIBOLD,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.HUGE,
    letterSpacing: LETTER_SPACING.DISPLAY,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.HUGE * LINE_HEIGHT_MULTIPLIERS.TIGHT,
  },
  heading2: {
    fontFamily: FONTS.ENGLISH_SEMIBOLD,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.XXLARGE,
    letterSpacing: TEXT_STYLES.SECTION_HEADER.letterSpacing,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.XXLARGE * TEXT_STYLES.SECTION_HEADER.lineHeightMultiplier,
  },
  // Over the titles it groups by size AND weight. As `heading3` a section
  // title was set exactly like the playlist rows beneath it.
  sectionTitle: {
    fontFamily: FONTS.ENGLISH_SEMIBOLD,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SECTION,
    letterSpacing: TEXT_STYLES.SECTION_TITLE.letterSpacing,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SECTION * TEXT_STYLES.SECTION_TITLE.lineHeightMultiplier,
  },
  heading3: {
    fontFamily: FONTS.ENGLISH_SEMIBOLD,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.LARGE,
    letterSpacing: TEXT_STYLES.CARD_TITLE.letterSpacing,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.LARGE * TEXT_STYLES.CARD_TITLE.lineHeightMultiplier,
  },
  label: {
    fontFamily: FONTS.ENGLISH_MEDIUM,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SMALL,
    letterSpacing: LETTER_SPACING.SLIGHT_POSITIVE,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.NORMAL,
  },
});

/** Immutable style lookup map - created once after styles */
const BASE_STYLE_MAP = {
  body: styles.body,
  bodyBold: styles.bodyBold,
  summary: styles.summary,
  caption: styles.caption,
  display: styles.display,
  sectionTitle: styles.sectionTitle,
  heading1: styles.heading1,
  heading2: styles.heading2,
  heading3: styles.heading3,
  label: styles.label,
  // A quiet section label, and the same 13pt medium as `label`: one style
  // under two names, by reference so they cannot drift. `label` names a control
  // or a field, `overline` the heading over a group. It used to be its own
  // style — 11pt ALL CAPS at +1.0 tracking, about +0.09em, four times the
  // magnitude of the tightest heading and in the opposite direction, so the one
  // place the scale spread its letters was also its smallest and least readable
  // text. Sentence case at 13pt reads as a label without shouting.
  overline: styles.label,
} as const;

/**
 * How much wider Inter's "…" is than the one Android makes room for, with some
 * to spare: 1.00em in Bold against 0.67em in the system font.
 */
const ELLIPSIS_ROOM = 1.6;

/**
 * Android truncates with the text view's own paint. That paint has the outer
 * style's size but the system typeface, and it ignores the reader's text size,
 * so the room it left for the "…" was too small and the last dot was cut off.
 *
 * Here the outer size only reserves that room. The text itself is nested and
 * keeps its real size, so it looks the same.
 */
function AndroidTruncatedText({ children, style, ...rest }: TextProps) {
  const { fontScale } = useWindowDimensions();
  const fontSize = StyleSheet.flatten(style)?.fontSize;
  if (fontSize === undefined) {
    return (
      <Text style={style} {...rest}>
        {children}
      </Text>
    );
  }
  const cap = rest.maxFontSizeMultiplier || Infinity;
  const scale = rest.allowFontScaling === false ? 1 : Math.min(fontScale, cap);

  return (
    <Text style={[style, { fontSize: fontSize * scale * ELLIPSIS_ROOM }]} {...rest}>
      <Text style={{ fontSize }}>{children}</Text>
    </Text>
  );
}

/** Large text on Android keeps the line height it was designed with. */
function useScaledLineHeight(
  style: StyleProp<TextStyle>,
  { allowFontScaling, maxFontSizeMultiplier }: TextProps,
): StyleProp<TextStyle> {
  const { fontScale } = useWindowDimensions();
  if (Platform.OS !== 'android' || fontScale <= 1 || allowFontScaling === false) return style;
  const { fontSize, lineHeight } = StyleSheet.flatten(style) ?? {};
  if (!fontSize || !lineHeight) return style;
  const scaled = androidLineHeight(
    fontSize,
    lineHeight,
    fontScale,
    maxFontSizeMultiplier || undefined,
  );
  return [style, { lineHeight: scaled }];
}

/** Maps semantic weight names to the Inter families bundled in assets/fonts. */
const WEIGHT_FONT_MAP = {
  bold: FONTS.ENGLISH_BOLD,
  normal: FONTS.ENGLISH,
  medium: FONTS.ENGLISH_MEDIUM,
  semibold: FONTS.ENGLISH_SEMIBOLD,
} as const satisfies Record<NonNullable<ThemedTextProps['weight']>, string>;

/** The next face up, for a reader with Bold Text on. Bold is the heaviest shipped. */
const HEAVIER_FACE = {
  [FONTS.ENGLISH]: FONTS.ENGLISH_SEMIBOLD,
  [FONTS.ENGLISH_MEDIUM]: FONTS.ENGLISH_BOLD,
  [FONTS.ENGLISH_SEMIBOLD]: FONTS.ENGLISH_BOLD,
  [FONTS.ENGLISH_BOLD]: FONTS.ENGLISH_BOLD,
} as const;

/**
 * ThemedText component provides consistent typography across the app
 * with automatic theming support and various text styles.
 * Enhanced with sophisticated color relationships and micro-typography optimizations.
 *
 * Arabic and Latin text are two components behind this one, chosen by `type`,
 * so each runs only its own hooks. As a single component every instance — 212
 * call sites, 12 of them Arabic — subscribed to the Arabic font and ran the
 * size debounce (a store subscription, a state and a timer on mount) for text
 * that never uses either.
 *
 * @example
 * // Default body text with theme colors
 * <ThemedText>Regular text</ThemedText>
 *
 * // Title text with enhanced typography
 * <ThemedText type="heading1">Title</ThemedText>
 *
 * // Semantic variants with optimized colors
 * <ThemedText colorName="error">Error message</ThemedText>
 *
 * // Custom semantic color from enhanced system
 * <ThemedText colorName="secondaryText">Author byline</ThemedText>
 */
export function ThemedText(props: ThemedTextProps) {
  const { type } = props;
  if (type === 'arabic' || type === 'arabicCompact') {
    return <ArabicThemedText {...props} type={type} />;
  }
  return <LatinThemedText {...props} type={type} />;
}

ThemedText.displayName = 'ThemedText';

type ArabicTextType = Extract<TextTypeName, 'arabic' | 'arabicCompact'>;

interface ArabicThemedTextProps extends ThemedTextProps {
  type: ArabicTextType;
}

interface LatinThemedTextProps extends ThemedTextProps {
  type?: Exclude<TextTypeName, ArabicTextType>;
}

/** `type="arabic"` / `"arabicCompact"`: the learner's Arabic face and size. */
function ArabicThemedText({
  style,
  type,
  // `weight` is deliberately ignored here: WEIGHT_FONT_MAP names Inter
  // families, which carry no Arabic glyphs, so applying it silently
  // discarded the user's chosen Arabic font for an OS fallback face.
  // Emphasize Arabic with size or color instead.
  weight: _weight,
  align,
  colorName,
  skipDefaultColor = false,
  numberOfLines,
  ellipsizeMode,
  ...rest
}: ArabicThemedTextProps) {
  const colors = useColors();
  const selectedArabicFont = useAppSelector(selectArabicFont);
  // Debounced to prevent flickering while the font-size slider moves
  const debouncedArabicFontSize = useDebouncedArabicFontSize(100);

  // Memoize style computation to prevent unnecessary recalculations
  const finalStyle = useMemo((): StyleProp<TextStyle> => {
    const textColor = getTextColor(colors, type, colorName, skipDefaultColor);
    const fontSize = debouncedArabicFontSize || LAYOUT.TYPOGRAPHY.SCALE.LARGE;
    return [
      type === 'arabicCompact'
        ? getCompactArabicTextStyle(fontSize, selectedArabicFont)
        : getArabicTextStyle(fontSize, {}, selectedArabicFont),
      textColor && { color: textColor },
      align && { textAlign: align },
      style,
    ].filter(Boolean);
  }, [
    colors,
    colorName,
    skipDefaultColor,
    type,
    debouncedArabicFontSize,
    selectedArabicFont,
    align,
    style,
  ]);
  const scaledStyle = useScaledLineHeight(finalStyle, rest);

  return (
    <Text
      accessibilityLanguage="ar"
      ellipsizeMode={ellipsizeMode}
      numberOfLines={numberOfLines}
      style={scaledStyle}
      {...rest}
    />
  );
}

/** Every other type: the bundled Inter faces, from the type scale above. */
function LatinThemedText({
  style,
  type = 'body',
  weight,
  align,
  colorName,
  skipDefaultColor = false,
  numberOfLines,
  ellipsizeMode,
  ...rest
}: LatinThemedTextProps) {
  const colors = useColors();
  const isBoldText = useBoldText();

  // Memoize style computation to prevent unnecessary recalculations
  const finalStyle = useMemo((): StyleProp<TextStyle> => {
    const textColor = getTextColor(colors, type, colorName, skipDefaultColor);
    const baseStyle = BASE_STYLE_MAP[type] || BASE_STYLE_MAP.body;
    const face = weight ? WEIGHT_FONT_MAP[weight] : baseStyle.fontFamily;

    // No opacity layer: the hierarchy is carried by the ink alone (see
    // DEFAULT_COLOR_BY_TYPE), so a colour handed in through `colorName` or
    // `style` renders at the contrast it was chosen for.
    return [
      baseStyle,
      textColor && { color: textColor },
      (weight || isBoldText) && { fontFamily: isBoldText ? HEAVIER_FACE[face] : face },
      align && { textAlign: align },
      style,
    ].filter(Boolean);
  }, [colors, colorName, isBoldText, skipDefaultColor, type, weight, align, style]);
  const scaledStyle = useScaledLineHeight(finalStyle, rest);

  // Text that shrinks to fit is never truncated.
  const truncates = numberOfLines !== undefined && !rest.adjustsFontSizeToFit;
  const TextComponent = Platform.OS === 'android' && truncates ? AndroidTruncatedText : Text;

  return (
    <TextComponent
      ellipsizeMode={ellipsizeMode}
      numberOfLines={numberOfLines}
      style={scaledStyle}
      {...rest}
    />
  );
}
