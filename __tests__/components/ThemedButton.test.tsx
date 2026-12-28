/**
 * ThemedButton Component Tests
 *
 * Tests themed button with different variants, sizes, and states.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { StyleSheet } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { PRESS_LOCK_WINDOW_MS } from '@/constants/animation';
import { controlOutline, tonalSurface } from '@/utils/colorUtils';
import { lightFeedback, selectionFeedback } from '@/utils/haptics';

// Use shared mock factories from componentMocks.tsx
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/theme/useThemeDetection', () =>
  require('@/__tests__/helpers/componentMocks').useThemeDetectionMockFactory(),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
}));

describe('ThemedButton', () => {
  const mockOnPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test('renders with title text', async () => {
      const { getByText } = await render(<ThemedButton title="Submit" onPress={mockOnPress} />);

      expect(getByText('Submit')).toBeTruthy();
    });

    test('renders with icon', async () => {
      const { getByTestId } = await render(
        <ThemedButton title="Add" icon="add" onPress={mockOnPress} />,
      );

      expect(getByTestId('mock-icon-add')).toHaveProp('name', 'add');
      expect(getByTestId('mock-icon-add')).toHaveProp('size', 20);
    });
  });

  describe('Variants and tones', () => {
    test.each([
      ['filled', { backgroundColor: '#4a7c59', borderColor: '#4a7c59' }],
      ['tonal', tonalSurface('#EEEEEE', '#4a7c59')],
      ['outlined', { backgroundColor: 'transparent', borderColor: controlOutline('#000000') }],
      ['ghost', { backgroundColor: 'transparent' }],
    ] as const)('paints the %s variant surface', async (variant, expectedStyle) => {
      const { getByTestId } = await render(
        <ThemedButton
          testID="themed-button"
          title={variant}
          variant={variant}
          onPress={mockOnPress}
        />,
      );

      expect(StyleSheet.flatten(getByTestId('themed-button').props.style)).toMatchObject(
        expectedStyle,
      );
    });

    test.each([
      ['default', '#4a7c59'],
      ['destructive', '#F44336'],
    ] as const)('uses the %s tone hue', async (tone, expectedHue) => {
      const { getByTestId } = await render(
        <ThemedButton testID="themed-button" title="Delete" tone={tone} onPress={mockOnPress} />,
      );

      expect(StyleSheet.flatten(getByTestId('themed-button').props.style)).toMatchObject({
        backgroundColor: expectedHue,
        borderColor: expectedHue,
      });
    });

    test('shifts its fill while pressed, and back on release', async () => {
      const { getByTestId } = await render(
        <ThemedButton testID="themed-button" title="Save" onPress={mockOnPress} />,
      );
      const fill = () =>
        StyleSheet.flatten(getByTestId('themed-button').props.style).backgroundColor;
      const resting = fill();

      await fireEvent(getByTestId('themed-button'), 'pressIn');
      expect(fill()).not.toBe(resting);

      await fireEvent(getByTestId('themed-button'), 'pressOut');
      expect(fill()).toBe(resting);
    });

    test('a destructive ghost is still announced as a button', async () => {
      const { getByTestId } = await render(
        <ThemedButton
          testID="themed-button"
          title="Ghost"
          tone="destructive"
          variant="ghost"
          onPress={mockOnPress}
        />,
      );

      expect(getByTestId('themed-button')).toHaveProp('accessibilityRole', 'button');
    });
  });

  describe('Accessibility', () => {
    // `getByRole` can't be used here: the Pressable is the react-native mock's
    // bare host element, not an accessibility element, so RNTL's role query
    // never matches it. The props themselves are what ship, so assert on those.
    test('defaults to the button role without the caller passing one', async () => {
      const { getByTestId } = await render(
        <ThemedButton testID="themed-button" title="Save" onPress={mockOnPress} />,
      );

      expect(getByTestId('themed-button')).toHaveProp('accessibilityRole', 'button');
    });

    test('reports the disabled state', async () => {
      const { getByTestId } = await render(
        <ThemedButton testID="themed-button" disabled title="Save" onPress={mockOnPress} />,
      );

      expect(getByTestId('themed-button').props.accessibilityState).toMatchObject({
        disabled: true,
      });
    });

    test('reports busy while loading, and stays disabled', async () => {
      const { getByTestId } = await render(
        <ThemedButton testID="themed-button" loading title="Save" onPress={mockOnPress} />,
      );

      expect(getByTestId('themed-button').props.accessibilityState).toMatchObject({
        busy: true,
        disabled: true,
      });
    });

    test('keeps its own colours while busy and greys out only when disabled', async () => {
      const { getByTestId, rerender } = await render(
        <ThemedButton testID="action" loading title="Save" onPress={mockOnPress} />,
      );
      expect(getByTestId('action')).toHaveStyle({ backgroundColor: '#4a7c59' });

      await rerender(<ThemedButton testID="action" disabled title="Save" onPress={mockOnPress} />);
      expect(getByTestId('action')).not.toHaveStyle({ backgroundColor: '#4a7c59' });
    });

    test('keeps the label holding the width while loading', async () => {
      const { getByLabelText, getByText } = await render(
        <ThemedButton loading title="Saving" onPress={mockOnPress} />,
      );

      // The spinner is centred over the label, which stays laid out so the
      // button never resizes, and stays the button's spoken name.
      expect(getByText('Saving')).toBeTruthy();
      expect(getByLabelText('Saving')).toBeTruthy();
    });
  });

  describe('Sizes', () => {
    test.each([
      ['small', 32, 12, 8],
      ['medium', 44, 16, 12],
      ['large', 48, 24, 16],
    ] as const)(
      'keeps the %s touch target when ghost padding takes over',
      async (size, minHeight, paddingHorizontal, paddingVertical) => {
        const { getByTestId, rerender } = await render(
          <ThemedButton testID="action" title="Save" size={size} onPress={mockOnPress} />,
        );
        expect(getByTestId('action')).toHaveStyle({
          minHeight,
          paddingHorizontal,
          paddingVertical,
        });
        await rerender(
          <ThemedButton
            testID="action"
            title="Save"
            size={size}
            variant="ghost"
            onPress={mockOnPress}
          />,
        );
        expect(getByTestId('action')).toHaveStyle({
          minHeight,
          paddingHorizontal: 8,
          paddingVertical: 8,
        });
      },
    );

    test('renders small size with 13pt text', async () => {
      const { getByText } = await render(
        <ThemedButton title="Small" size="small" onPress={mockOnPress} />,
      );

      expect(StyleSheet.flatten(getByText('Small').props.style)).toMatchObject({ fontSize: 13 });
    });

    test('renders medium size with 16pt text by default', async () => {
      const { getByText } = await render(<ThemedButton title="Medium" onPress={mockOnPress} />);

      expect(StyleSheet.flatten(getByText('Medium').props.style)).toMatchObject({ fontSize: 16 });
    });

    test('renders large size with 18pt text', async () => {
      const { getByText } = await render(
        <ThemedButton title="Large" size="large" onPress={mockOnPress} />,
      );

      expect(StyleSheet.flatten(getByText('Large').props.style)).toMatchObject({ fontSize: 18 });
    });
  });

  describe('Interactions', () => {
    test('calls onPress when pressed', async () => {
      const { getByText } = await render(<ThemedButton title="Click Me" onPress={mockOnPress} />);

      await fireEvent.press(getByText('Click Me'));

      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    test('does not call onPress when disabled', async () => {
      const { getByText } = await render(
        <ThemedButton title="Disabled" disabled onPress={mockOnPress} />,
      );

      await fireEvent.press(getByText('Disabled'));

      expect(mockOnPress).not.toHaveBeenCalled();
    });
  });

  describe('Haptics', () => {
    // A plain press is tier 0 of the ladder in utils/haptics. The default used
    // to be `light` — tier 1, an outcome — so every button outweighed the result
    // it led to.
    test('a plain press fires the selection tick, not an outcome', async () => {
      const { getByText } = await render(<ThemedButton title="Continue" onPress={mockOnPress} />);

      await fireEvent.press(getByText('Continue'));

      expect(selectionFeedback).toHaveBeenCalledTimes(1);
      expect(lightFeedback).not.toHaveBeenCalled();
      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    test('a button whose action reports its own outcome is silent', async () => {
      const { getByText } = await render(
        <ThemedButton hapticType="none" title="Save" onPress={mockOnPress} />,
      );

      await fireEvent.press(getByText('Save'));

      expect(mockOnPress).toHaveBeenCalledTimes(1);
      expect(selectionFeedback).not.toHaveBeenCalled();
    });
  });

  describe('Press lock', () => {
    // The regression test for the bug that motivated usePressLock: the previous
    // guard lived in state, so both halves of a double-tap read the pre-commit
    // value and both fired.
    test('ignores a second press inside the lock window', async () => {
      const { getByText } = await render(<ThemedButton title="Start" onPress={mockOnPress} />);

      await fireEvent.press(getByText('Start'));
      await fireEvent.press(getByText('Start'));

      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    test('accepts a press again once the window has passed', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));

      const { getByText } = await render(<ThemedButton title="Start" onPress={mockOnPress} />);

      await fireEvent.press(getByText('Start'));
      jest.advanceTimersByTime(PRESS_LOCK_WINDOW_MS + 1);
      await fireEvent.press(getByText('Start'));

      expect(mockOnPress).toHaveBeenCalledTimes(2);

      jest.useRealTimers();
    });
  });

  describe('Layout', () => {
    test('fullWidth stretches the button', async () => {
      const { getByTestId } = await render(
        <ThemedButton fullWidth testID="cta" title="Continue" onPress={mockOnPress} />,
      );

      expect(StyleSheet.flatten(getByTestId('cta').props.style)).toMatchObject({
        alignSelf: 'stretch',
      });
    });
  });

  describe('Edge Cases', () => {
    test('keeps long titles to one line', async () => {
      const longTitle = 'This is a very long button title that might wrap';
      const { getByText } = await render(<ThemedButton title={longTitle} onPress={mockOnPress} />);

      expect(getByText(longTitle)).toHaveProp('numberOfLines', 1);
    });
  });
});
