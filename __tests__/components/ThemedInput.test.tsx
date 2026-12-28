/**
 * ThemedInput Component Tests
 *
 * Tests themed input with focus states, icons, and error handling.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { ThemedInput } from '@/components/primitives/ThemedInput';
import { FONTS } from '@/constants/fonts';

// Use shared mock factory from componentMocks.tsx
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

describe('ThemedInput', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    test('renders with placeholder', async () => {
      const { getByPlaceholderText } = await render(<ThemedInput placeholder="Enter text" />);

      expect(getByPlaceholderText('Enter text')).toBeTruthy();
    });

    test('renders with value', async () => {
      const { getByDisplayValue } = await render(<ThemedInput value="Test value" />);

      expect(getByDisplayValue('Test value')).toBeTruthy();
    });
  });

  describe('Focus States', () => {
    test('handles focus event', async () => {
      const onFocus = jest.fn();
      const { getByPlaceholderText, getByTestId } = await render(
        <ThemedInput icon="mail-outline" placeholder="Focus me" onFocus={onFocus} />,
      );
      const input = getByPlaceholderText('Focus me');

      const restingInk = getByTestId('mock-icon-mail-outline').props.color;

      await fireEvent(input, 'focus');

      expect(onFocus).toHaveBeenCalledTimes(1);
      // The ring carries the state; the icon keeps its resting ink.
      expect(getByTestId('mock-icon-mail-outline')).toHaveProp('color', restingInk);
    });

    test('handles blur event', async () => {
      const onBlur = jest.fn();
      const { getByPlaceholderText } = await render(
        <ThemedInput placeholder="Blur me" onBlur={onBlur} />,
      );

      await fireEvent(getByPlaceholderText('Blur me'), 'blur');

      expect(onBlur).toHaveBeenCalled();
    });
  });

  describe('Text Input', () => {
    test('handles text change', async () => {
      const onChangeText = jest.fn();
      const { getByPlaceholderText } = await render(
        <ThemedInput placeholder="Type here" onChangeText={onChangeText} />,
      );

      await fireEvent.changeText(getByPlaceholderText('Type here'), 'New text');

      expect(onChangeText).toHaveBeenCalledWith('New text');
    });
  });

  describe('Error State', () => {
    test('displays error message', async () => {
      const { getByText } = await render(<ThemedInput error="Invalid input" />);

      expect(getByText('Invalid input')).toBeTruthy();
    });
  });

  describe('Hint State', () => {
    test('displays hint message', async () => {
      const { getByText } = await render(<ThemedInput hint="Enter your email" />);

      expect(getByText('Enter your email')).toBeTruthy();
    });

    test('error takes precedence over hint', async () => {
      const { getByText, queryByText } = await render(
        <ThemedInput error="Error message" hint="Hint message" />,
      );

      expect(getByText('Error message')).toBeTruthy();
      expect(queryByText('Hint message')).toBeNull();
    });
  });

  describe('Icons', () => {
    test('renders the requested left icon', async () => {
      const { getByTestId } = await render(<ThemedInput icon="mail-outline" placeholder="Email" />);

      expect(getByTestId('mock-icon-mail-outline')).toHaveProp('name', 'mail-outline');
    });

    test('exposes the right-icon action to screen readers', async () => {
      const { getByLabelText, getByTestId } = await render(
        <ThemedInput
          rightIcon="eye"
          rightIconAccessibilityLabel="Show password"
          placeholder="Password"
        />,
      );

      expect(getByTestId('mock-icon-eye')).toHaveProp('name', 'eye');
      expect(getByLabelText('Show password')).toHaveProp('accessibilityRole', 'button');
    });

    test('invokes the right-icon action when pressed', async () => {
      const onRightIconPress = jest.fn();
      const { getByLabelText } = await render(
        <ThemedInput
          rightIcon="eye"
          rightIconAccessibilityLabel="Show password"
          placeholder="Password"
          onRightIconPress={onRightIconPress}
        />,
      );

      await fireEvent.press(getByLabelText('Show password'));

      expect(onRightIconPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('Typography', () => {
    // A TextInput inherits no font family, so typed text fell back to SF Pro /
    // Roboto while every other English string in the app is Inter.
    test('sets typed text in the English face', async () => {
      const { getByPlaceholderText } = await render(<ThemedInput placeholder="email" />);

      const style = [getByPlaceholderText('email').props.style]
        .flat(Infinity)
        .reduce<Record<string, unknown>>(
          (acc, entry) => (entry && typeof entry === 'object' ? { ...acc, ...entry } : acc),
          {},
        );
      expect(style.fontFamily).toBe(FONTS.ENGLISH);
    });
  });

  describe('Multiline', () => {
    // The feedback form's message box used to be a raw TextInput: no app font,
    // no selection colour, its own border. It is this variant now.
    test('is a top-aligned prose field with sentence case and autocorrect', async () => {
      const { getByPlaceholderText } = await render(
        <ThemedInput multiline placeholder="Message" />,
      );

      const input = getByPlaceholderText('Message');
      expect(input.props.multiline).toBe(true);
      expect(input.props.textAlignVertical).toBe('top');
      expect(input.props.autoCapitalize).toBe('sentences');
      expect(input.props.autoCorrect).toBe(true);
    });

    test('a caller still overrides the prose defaults', async () => {
      const { getByPlaceholderText } = await render(
        <ThemedInput multiline autoCapitalize="none" placeholder="Message" />,
      );

      expect(getByPlaceholderText('Message').props.autoCapitalize).toBe('none');
    });
  });

  describe('Accessibility', () => {
    test('disables auto capitalization', async () => {
      const { getByPlaceholderText } = await render(<ThemedInput placeholder="email" />);

      const input = getByPlaceholderText('email');
      expect(input.props.autoCapitalize).toBe('none');
    });

    test('disables auto correct', async () => {
      const { getByPlaceholderText } = await render(<ThemedInput placeholder="email" />);

      const input = getByPlaceholderText('email');
      expect(input.props.autoCorrect).toBeFalsy();
    });
  });
});
