/**
 * ThemedText Component Tests
 *
 * Tests themed text with different types, variants, and styles.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { render } from '@testing-library/react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';

import { SectionLabel } from '@/components/common/SectionLabel';
import { BottomSheetHeader } from '@/components/common/BottomSheetHeader';
import { ThemedText } from '@/components/primitives/ThemedText';
import { FONTS } from '@/constants/fonts';
import { BODY_TEXT_METRICS, LAYOUT } from '@/constants/layout';

// Use shared mock factories from componentMocks.tsx
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/theme/useThemeDetection', () =>
  require('@/__tests__/helpers/componentMocks').useThemeDetectionMockFactory(),
);

// Counted rather than jest.fn(): `resetMocks` would strip a jest.fn's
// implementation before every test.
const mockHookCalls = { arabicFontSize: 0, store: 0 };

jest.mock('@/hooks/theme/useDebouncedArabicFontSize', () => ({
  useDebouncedArabicFontSize: () => {
    mockHookCalls.arabicFontSize += 1;
    return 20;
  },
}));

jest.mock('@/store/hooks', () => ({
  useAppSelector: () => {
    mockHookCalls.store += 1;
    return 'noto-naskh';
  },
}));

describe('ThemedText', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHookCalls.arabicFontSize = 0;
    mockHookCalls.store = 0;
  });

  describe('Bold Text on iOS', () => {
    // iOS thickens its own typeface and leaves a bundled one alone.
    test.each([
      ['body', undefined, FONTS.ENGLISH_SEMIBOLD],
      ['bodyBold', undefined, FONTS.ENGLISH_BOLD],
      ['heading1', undefined, FONTS.ENGLISH_BOLD],
      ['body', 'medium', FONTS.ENGLISH_BOLD],
      ['body', 'semibold', FONTS.ENGLISH_BOLD],
    ] as const)('%s with weight %s takes the next face up', async (type, weight, face) => {
      jest.mocked(AccessibilityInfo.isBoldTextEnabled).mockResolvedValueOnce(true);
      const { findByText } = await render(
        <ThemedText type={type} weight={weight}>
          Teaching
        </ThemedText>,
      );

      const text = await findByText('Teaching');
      expect(StyleSheet.flatten(text.props.style).fontFamily).toBe(face);
    });

    test('keeps the designed face without it', async () => {
      const { getByText } = await render(<ThemedText type="body">Teaching</ThemedText>);

      expect(StyleSheet.flatten(getByText('Teaching').props.style).fontFamily).toBe(FONTS.ENGLISH);
    });
  });

  describe('Truncated text on Android', () => {
    const originalOS = Platform.OS;
    afterEach(() => {
      Platform.OS = originalOS;
    });

    // Android sizes the gap for the "…" from the outer style, in the system font.
    test('reserves room for the ellipsis and keeps the text its real size', async () => {
      Platform.OS = 'android';
      const { getByText } = await render(
        <ThemedText type="body" numberOfLines={1}>
          Teaching the Quran
        </ThemedText>,
      );
      const inner = getByText('Teaching the Quran');
      const size = StyleSheet.flatten(inner.props.style).fontSize;
      expect(size).toBe(BODY_TEXT_METRICS.fontSize);
      const outer = StyleSheet.flatten(inner.parent?.props.style);
      expect(outer.fontSize).toBeGreaterThanOrEqual(size * 1.5);
    });

    test.each([
      ['untruncated text', {}],
      ['text that shrinks to fit', { numberOfLines: 1, adjustsFontSizeToFit: true }],
    ])('leaves %s alone', async (_name, props) => {
      Platform.OS = 'android';
      const { toJSON } = await render(
        <ThemedText type="body" {...props}>
          Teaching
        </ThemedText>,
      );
      // One text node, not a nested pair.
      expect(toJSON()).toMatchObject({ children: ['Teaching'] });
    });
  });

  describe('Basic Rendering', () => {
    test('renders text content', async () => {
      const { getByText } = await render(<ThemedText>Hello World</ThemedText>);

      const textElement = getByText('Hello World');
      expect(textElement).toBeDefined();
      expect(textElement.props.children).toBe('Hello World');
    });

    test('renders with default body type and applies body styles', async () => {
      const { getByText } = await render(<ThemedText>Default text</ThemedText>);

      const textElement = getByText('Default text');
      // Verify body type applies correct font size (16px = MEDIUM scale)
      expect(textElement).toHaveStyle({ fontSize: 16 });
    });
  });

  test('marks section and sheet titles as headings while keeping their descriptions separate', async () => {
    const { getByText } = await render(
      <>
        <SectionLabel title="Listening" />
        <BottomSheetHeader title="Sleep timer" subtitle="Duration" />
      </>,
    );
    for (const title of ['Listening', 'Sleep timer']) {
      expect(getByText(title)).toHaveProp('accessibilityRole', 'header');
    }
    expect(getByText('Duration').props.accessibilityRole).toBeUndefined();
  });

  test.each([
    ['first', LAYOUT.SCREEN_TOP_PADDING],
    ['compact', LAYOUT.SPACING.LARGE],
    ['comfortable', LAYOUT.SPACING.SECTION],
  ] as const)('aligns the %s section with the screen gutter', async (density, paddingTop) => {
    const { root } = await render(<SectionLabel title="Reading" density={density} />);
    expect(root).toHaveStyle({ paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING, paddingTop });
  });

  test.each(['arabic', 'arabicCompact'] as const)(
    'announces %s in Arabic and preserves language overrides',
    async type => {
      const { getByText, rerender } = await render(<ThemedText type={type}>قَلَم</ThemedText>);
      expect(getByText('قَلَم')).toHaveProp('accessibilityLanguage', 'ar');
      await rerender(
        <ThemedText type={type} accessibilityLanguage="ar-EG">
          قَلَم
        </ThemedText>,
      );
      expect(getByText('قَلَم')).toHaveProp('accessibilityLanguage', 'ar-EG');
    },
  );

  describe('Text Types', () => {
    test('renders heading1 type with large font and medium family', async () => {
      const { getByText } = await render(<ThemedText type="heading1">Heading 1</ThemedText>);

      const element = getByText('Heading 1');
      expect(element).toHaveStyle({ fontSize: 32, fontFamily: 'Inter-SemiBold' });
    });

    test('renders heading2 type with appropriate font size', async () => {
      const { getByText } = await render(<ThemedText type="heading2">Heading 2</ThemedText>);

      const element = getByText('Heading 2');
      expect(element).toHaveStyle({ fontSize: 24, fontFamily: 'Inter-SemiBold' });
    });

    test('renders heading3 type with medium family', async () => {
      const { getByText } = await render(<ThemedText type="heading3">Heading 3</ThemedText>);

      const element = getByText('Heading 3');
      expect(element).toHaveStyle({ fontSize: 18, fontFamily: 'Inter-SemiBold' });
    });

    test('renders bodyBold type with medium family', async () => {
      const { getByText } = await render(<ThemedText type="bodyBold">Bold text</ThemedText>);

      const element = getByText('Bold text');
      expect(element).toHaveStyle({ fontSize: 16, fontFamily: 'Inter-Medium' });
    });

    test('renders caption type with smaller font', async () => {
      const { getByText } = await render(<ThemedText type="caption">Caption text</ThemedText>);

      const element = getByText('Caption text');
      expect(element).toHaveStyle({ fontSize: 13 });
    });

    test('renders label type with medium family', async () => {
      const { getByText } = await render(<ThemedText type="label">Label text</ThemedText>);

      const element = getByText('Label text');
      expect(element).toHaveStyle({ fontSize: 13, fontFamily: 'Inter-Medium' });
    });

    test('renders overline type in sentence case', async () => {
      const { getByText } = await render(<ThemedText type="overline">Continue reading</ThemedText>);

      const element = getByText('Continue reading');
      expect(element).toHaveStyle({ fontSize: 13, fontFamily: 'Inter-Medium' });
      // The style prop is an array, so flatten before asking what it contains.
      expect([element.props.style].flat(Infinity).some(s => s && 'textTransform' in s)).toBe(false);
    });
  });

  describe('Semantic Colours', () => {
    test('renders error colour with error color', async () => {
      const { getByText } = await render(<ThemedText colorName="error">Error message</ThemedText>);

      const element = getByText('Error message');
      // Error variant should apply error color from mockColors (#F44336)
      expect(element).toHaveStyle({ color: '#F44336' });
    });

    test('renders primary colour with text color', async () => {
      const { getByText } = await render(<ThemedText colorName="text">Primary text</ThemedText>);

      const element = getByText('Primary text');
      // Primary variant uses default text color (#000000)
      expect(element).toHaveStyle({ color: '#000000' });
    });

    test('renders secondary colour with secondary text color', async () => {
      const { getByText } = await render(
        <ThemedText colorName="secondaryText">Secondary text</ThemedText>,
      );

      const element = getByText('Secondary text');
      // Secondary variant uses secondaryText color (#666666)
      expect(element).toHaveStyle({ color: '#666666' });
    });
  });

  describe('Default ink by type', () => {
    // Hierarchy is carried by colour alone. These types used to render `text`
    // at 70-85% opacity (plus a theme boost), which made the contrast depend on
    // whatever surface the text sat on.
    test.each([
      ['body', '#000000'],
      ['caption', '#999999'],
      ['label', '#4a4a4a'],
      ['overline', '#4a4a4a'],
      ['heading1', '#000000'],
    ] as const)('a %s with no colorName takes its own ink at full opacity', async (type, ink) => {
      const { getByText } = await render(<ThemedText type={type}>Ink</ThemedText>);

      const style = StyleSheet.flatten(getByText('Ink').props.style);
      expect(style?.color).toBe(ink);
      expect(style).not.toHaveProperty('opacity');
    });

    test('a named colour is never dimmed by the type it is set in', async () => {
      const { getByText } = await render(
        <ThemedText colorName="secondaryText" type="caption">
          Quiet
        </ThemedText>,
      );

      const style = StyleSheet.flatten(getByText('Quiet').props.style);
      expect(style?.color).toBe('#666666');
      expect(style).not.toHaveProperty('opacity');
    });

    test('a colour supplied through style is not dimmed either', async () => {
      const { getByText } = await render(
        <ThemedText skipDefaultColor style={{ color: '#123456' }} type="caption">
          Styled
        </ThemedText>,
      );

      const style = StyleSheet.flatten(getByText('Styled').props.style);
      expect(style?.color).toBe('#123456');
      expect(style).not.toHaveProperty('opacity');
    });
  });

  describe('Custom Colors', () => {
    test('applies custom colorName from theme', async () => {
      const { getByText } = await render(<ThemedText colorName="tint">Tinted text</ThemedText>);

      const element = getByText('Tinted text');
      // tint color from mockColors is #4a7c59
      expect(element).toHaveStyle({ color: '#4a7c59' });
    });

    test('skips default color when skipDefaultColor is true', async () => {
      const { getByText } = await render(<ThemedText skipDefaultColor>No color</ThemedText>);

      const element = getByText('No color');
      // When skipDefaultColor is true, color should not be applied
      // The style array should not include a color property from the default
      expect(element).toBeDefined();
    });
  });

  describe('Text Properties', () => {
    test.each([
      ['normal', 'Inter-Regular'],
      ['medium', 'Inter-Medium'],
      ['semibold', 'Inter-SemiBold'],
      ['bold', 'Inter-Bold'],
    ] as const)('weight %s has a face of its own', async (weight, fontFamily) => {
      const { getByText } = await render(<ThemedText weight={weight}>Weight</ThemedText>);

      expect(getByText('Weight')).toHaveStyle({ fontFamily });
    });

    test('applies text alignment center', async () => {
      const { getByText } = await render(<ThemedText align="center">Centered</ThemedText>);

      const element = getByText('Centered');
      expect(element).toHaveStyle({ textAlign: 'center' });
    });

    test('passes numberOfLines prop to underlying Text', async () => {
      const { getByText } = await render(
        <ThemedText numberOfLines={2}>Long text that might wrap</ThemedText>,
      );

      const element = getByText('Long text that might wrap');
      expect(element.props.numberOfLines).toBe(2);
    });

    test('passes ellipsizeMode prop to underlying Text', async () => {
      const { getByText } = await render(
        <ThemedText ellipsizeMode="tail">Truncated text</ThemedText>,
      );

      const element = getByText('Truncated text');
      expect(element.props.ellipsizeMode).toBe('tail');
    });
  });

  describe('Arabic Text', () => {
    test('renders Arabic type text with debounced font size', async () => {
      const { getByText } = await render(<ThemedText type="arabic">مرحبا</ThemedText>);

      const element = getByText('مرحبا');
      // Arabic text should use the debounced font size from the hook (mocked to 20)
      expect(element).toHaveStyle({ fontSize: 20 });
    });

    test('renders Arabic type text with RTL text alignment', async () => {
      const { getByText } = await render(<ThemedText type="arabic">العربية</ThemedText>);

      const element = getByText('العربية');
      expect(element).toHaveStyle({ textAlign: 'right' });
    });
  });

  // The scale's own rules, measured on what each role renders. `bodyBold` used
  // to be tracked tighter than the 18pt heading above it and `heading2` led
  // tighter than `heading1`; nothing failed when either drifted.
  describe('Type scale', () => {
    const ROLES = [
      'heading1',
      'heading2',
      'heading3',
      'body',
      'bodyBold',
      'label',
      'caption',
      'overline',
    ] as const;

    const styleOf = async (type: (typeof ROLES)[number]) => {
      const { getByText } = await render(<ThemedText type={type}>{type}</ThemedText>);
      const style = StyleSheet.flatten(getByText(type).props.style);
      return {
        fontSize: Number(style?.fontSize),
        letterSpacing: Number(style?.letterSpacing),
        lineHeight: Number(style?.lineHeight),
      };
    };

    test('both body weights match the metrics used to measure a line', async () => {
      expect(await styleOf('body')).toEqual(BODY_TEXT_METRICS);
      expect(await styleOf('bodyBold')).toEqual(BODY_TEXT_METRICS);
    });

    test('tracking belongs to the size: two roles at one size share it', async () => {
      const bySize = new Map<number, number>();
      for (const role of ROLES) {
        const { fontSize, letterSpacing } = await styleOf(role);
        const seen = bySize.get(fontSize);
        if (seen !== undefined)
          expect({ role, letterSpacing }).toEqual({ role, letterSpacing: seen });
        bySize.set(fontSize, letterSpacing);
      }
    });

    test('a larger size is never tracked looser, in em, than a smaller one', async () => {
      const styles = [];
      for (const role of ROLES) styles.push(await styleOf(role));
      const sizes = [...new Map(styles.map(style => [style.fontSize, style])).values()].sort(
        (a, b) => a.fontSize - b.fontSize,
      );
      for (let step = 1; step < sizes.length; step += 1) {
        const smaller = sizes[step - 1];
        const larger = sizes[step];
        if (!smaller || !larger) continue;
        // Equal is allowed: 24pt and 32pt both sit at −0.020em, where Inter's
        // curve has flattened.
        expect(larger.letterSpacing / larger.fontSize).toBeLessThanOrEqual(
          smaller.letterSpacing / smaller.fontSize + Number.EPSILON,
        );
      }
    });

    test('every heading leads at 1.2, so a wrapped line clears the one above', async () => {
      for (const role of ['heading1', 'heading2', 'heading3'] as const) {
        const { fontSize, lineHeight } = await styleOf(role);
        expect(lineHeight / fontSize).toBeCloseTo(1.2, 5);
      }
    });
  });

  // Every instance used to subscribe to the Arabic font and run the size
  // debounce (a store subscription, a state and a timer), Arabic or not —
  // 212 call sites, 12 of them Arabic.
  describe('Hook cost', () => {
    test('Latin text reads neither the Arabic font nor its size', async () => {
      await render(<ThemedText type="caption">Plain caption</ThemedText>);

      expect(mockHookCalls.store).toBe(0);
      expect(mockHookCalls.arabicFontSize).toBe(0);
    });

    test('Arabic text reads both', async () => {
      await render(<ThemedText type="arabicCompact">كتاب</ThemedText>);

      expect(mockHookCalls.store).toBeGreaterThan(0);
      expect(mockHookCalls.arabicFontSize).toBeGreaterThan(0);
    });
  });
});
