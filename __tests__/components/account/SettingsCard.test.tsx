/**
 * SettingsCard Component Tests
 *
 * Tests settings card with different right-side variants.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { SettingsCard } from '@/components/account/SettingsCard';

// Use shared mock factories
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory({
    interactiveSecondary: '#666666',
    textTertiary: '#888888',
  }),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

jest.mock('@/utils/haptics', () => ({
  selectionFeedback: jest.fn(),
  toggleFeedback: jest.fn(),
}));

describe('SettingsCard', () => {
  const mockOnPress = jest.fn();
  const mockOnToggleChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test('renders with icon and label', async () => {
      const { getByText } = await render(
        <SettingsCard icon="settings" label="Settings" onPress={mockOnPress} />,
      );
      expect(getByText('Settings')).toBeTruthy();
    });

    test('renders with subtitle when provided', async () => {
      const { getByText } = await render(
        <SettingsCard
          icon="settings"
          label="Settings"
          subtitle="Configure app settings"
          onPress={mockOnPress}
        />,
      );
      expect(getByText('Settings')).toBeTruthy();
      expect(getByText('Configure app settings')).toBeTruthy();
    });
  });

  describe('Right Side Variants', () => {
    test('a switch is announced with the line under its label', async () => {
      const { getByLabelText } = await render(
        <SettingsCard
          icon="mic"
          label="Speak the answer"
          subtitle="Downloading 43%"
          rightType="toggle"
          toggleValue
          onToggleChange={mockOnToggleChange}
        />,
      );
      expect(getByLabelText('Speak the answer. Downloading 43%').props.accessibilityRole).toBe(
        'switch',
      );
    });

    test('renders a chevron for rightType="chevron"', async () => {
      const { getByTestId } = await render(
        <SettingsCard icon="settings" label="Settings" rightType="chevron" onPress={mockOnPress} />,
      );
      expect(getByTestId('mock-icon-chevron-forward').props.name).toBe('chevron-forward');
    });

    // An omitted rightType used to fall through to the chevron, so "Signed in
    // as" (a static row) and "Remove voice model" (an alert, like Sign out and
    // Reset, which pass "none") both promised a destination they don't have.
    test('draws no affordance when rightType is omitted', async () => {
      const { queryByTestId } = await render(
        <SettingsCard
          icon="person-circle-outline"
          label="Signed in as"
          subtitle="me@example.com"
        />,
      );
      expect(queryByTestId('mock-icon-chevron-forward')).toBeNull();
      expect(queryByTestId('mock-icon-open-outline')).toBeNull();
    });

    test('renders text with chevron', async () => {
      const { getByText } = await render(
        <SettingsCard
          icon="language"
          label="Language"
          rightType="text-chevron"
          rightText="English"
          onPress={mockOnPress}
        />,
      );
      expect(getByText('English')).toBeTruthy();
    });

    test('renders a labeled toggle switch with its checked state', async () => {
      const { getByLabelText } = await render(
        <SettingsCard
          icon="notifications"
          label="Notifications"
          rightType="toggle"
          toggleValue={true}
          onToggleChange={mockOnToggleChange}
        />,
      );
      expect(getByLabelText('Notifications').props.accessibilityState).toEqual({
        checked: true,
        disabled: false,
      });
    });

    test('renders custom component', async () => {
      const { View, Text } = require('react-native');
      const CustomComponent = <Text testID="custom">Custom</Text>;

      const { getByTestId } = await render(
        <SettingsCard
          icon="star-outline"
          label="Custom"
          rightType="custom"
          rightComponent={CustomComponent}
        />,
      );
      expect(getByTestId('custom')).toBeTruthy();
    });

    test('renders without right element when type is none', async () => {
      const { queryByTestId } = await render(
        <SettingsCard
          icon="information-circle"
          label="About"
          rightType="none"
          onPress={mockOnPress}
        />,
      );
      expect(queryByTestId('mock-icon-chevron-forward')).toBeNull();
      expect(queryByTestId('mock-icon-open-outline')).toBeNull();
    });
  });

  describe('Text Color Variants', () => {
    test('renders default text color', async () => {
      const { getByText } = await render(
        <SettingsCard icon="settings" label="Settings" textColor="default" onPress={mockOnPress} />,
      );
      expect(getByText('Settings')).toBeTruthy();
    });

    test('renders error text color', async () => {
      const { getByText } = await render(
        <SettingsCard
          icon="trash"
          label="Delete Account"
          textColor="error"
          onPress={mockOnPress}
        />,
      );
      expect(getByText('Delete Account')).toBeTruthy();
    });
  });

  describe('Interactions', () => {
    test('calls onPress when card is pressed', async () => {
      const { getByText } = await render(
        <SettingsCard icon="settings" label="Settings" onPress={mockOnPress} />,
      );

      await fireEvent.press(getByText('Settings'));
      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    test('calls onToggleChange when toggle is switched', async () => {
      const { getByLabelText } = await render(
        <SettingsCard
          icon="notifications"
          label="Notifications"
          rightType="toggle"
          toggleValue={false}
          onToggleChange={mockOnToggleChange}
        />,
      );
      await fireEvent.press(getByLabelText('Notifications'));
      expect(mockOnToggleChange).toHaveBeenCalledTimes(1);
      expect(mockOnToggleChange).toHaveBeenCalledWith(true);
    });

    test('flips the switch from anywhere on the row, with the haptic after the change', async () => {
      const { toggleFeedback } = require('@/utils/haptics');
      const { getByLabelText, getByTestId } = await render(
        <SettingsCard
          icon="notifications"
          label="Notifications"
          rightType="toggle"
          toggleValue={true}
          onToggleChange={mockOnToggleChange}
        />,
      );

      // The row is the control; the switch inside it only draws the state.
      expect(getByLabelText('Notifications').props.accessibilityRole).toBe('switch');
      expect(
        getByTestId('native-switch', { includeHiddenElements: true }).props.nativeSwitchValue,
      ).toBe(true);

      await fireEvent.press(getByLabelText('Notifications'));

      expect(mockOnToggleChange).toHaveBeenCalledWith(false);
      expect(toggleFeedback).toHaveBeenCalledTimes(1);
      expect(toggleFeedback).toHaveBeenCalledWith(false);
      // After, or turning haptics on would be silent and turning them off felt.
      expect(mockOnToggleChange.mock.invocationCallOrder[0]).toBeLessThan(
        toggleFeedback.mock.invocationCallOrder[0],
      );
    });
  });

  describe('Custom Styling', () => {
    test('accepts custom background color', async () => {
      const { toJSON } = await render(
        <SettingsCard
          icon="settings"
          label="Settings"
          backgroundColor="#FF0000"
          onPress={mockOnPress}
        />,
      );
      expect(JSON.stringify(toJSON())).toContain('"backgroundColor":"#FF0000"');
    });

    test('accepts custom icon color', async () => {
      const { getByTestId } = await render(
        <SettingsCard icon="settings" label="Settings" iconColor="#00FF00" onPress={mockOnPress} />,
      );
      expect(getByTestId('mock-icon-settings').props.color).toBe('#00FF00');
    });
  });
});
