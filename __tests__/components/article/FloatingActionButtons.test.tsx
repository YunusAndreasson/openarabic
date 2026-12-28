/**
 * FloatingActionButtons Component Tests
 *
 * Tests article floating action buttons (close and Read later).
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { STRINGS } from '@/constants/strings';
import { FloatingActionButtons } from '@/components/article/FloatingActionButtons';

// Mock reanimated
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

// Mock theme hook
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory({
    elevation1: '#F5F5F5',
    elevation2: '#EEEEEE',
    secondaryText: '#666666',
    tint: '#4a7c59',
  }),
);

// Mock animations hook
jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

// Mock expo vector icons
jest.mock('@/components/ui/Icon', () => {
  const { View } = require('react-native');
  const React = require('react');
  return {
    Icon: ({ name, color }: { name: string; color: string }) =>
      React.createElement(View, { testID: `icon-${name}`, accessibilityHint: color }),
  };
});

/** The reader covers the page it opened over. */
const arrived = { get: () => 1 } as SharedValue<number>;

describe('FloatingActionButtons', () => {
  const mockOnToggleReadingList = jest.fn(async (..._args: unknown[]) => undefined);
  const mockOnClose = jest.fn();
  // `isListening`, `isListenLoading` and `onToggleListen` are required props that
  // this suite never passed, so the listen control rendered from `undefined`.
  const mockOnToggleListen = jest.fn();
  const mockOnTextOptions = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Aa opens the text options', async () => {
    const { getByLabelText } = await render(
      <FloatingActionButtons
        arrival={arrived}
        isInReadingList={false}
        onToggleReadingList={mockOnToggleReadingList}
        onClose={mockOnClose}
        isListening={false}
        isListenLoading={false}
        onToggleListen={mockOnToggleListen}
        onTextOptions={mockOnTextOptions}
      />,
    );

    await fireEvent.press(getByLabelText(STRINGS.ARABIC_FONT));

    expect(mockOnTextOptions).toHaveBeenCalledTimes(1);
  });

  describe('Rendering', () => {
    test('renders close button', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      expect(getByTestId('icon-close')).toBeTruthy();
    });

    test('renders bookmark outline when not in reading list', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      expect(getByTestId('icon-bookmark-outline')).toBeTruthy();
    });

    test('renders filled bookmark when in reading list', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={true}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      expect(getByTestId('icon-bookmark')).toBeTruthy();
    });
  });

  test('offers the labelled share action only when the reader supplies a public link', async () => {
    const props = {
      arrival: arrived,
      isInReadingList: false,
      onToggleReadingList: mockOnToggleReadingList,
      onClose: mockOnClose,
      isListening: false,
      isListenLoading: false,
      onToggleListen: mockOnToggleListen,
      onTextOptions: mockOnTextOptions,
    };
    const onShare = jest.fn();
    const { queryByLabelText, getByLabelText, rerender } = await render(
      <FloatingActionButtons {...props} />,
    );
    expect(queryByLabelText(STRINGS.SHARE_ARTICLE)).toBeNull();

    await rerender(<FloatingActionButtons {...props} onShare={onShare} />);
    await fireEvent.press(getByLabelText(STRINGS.SHARE_ARTICLE));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  describe('Listen Button', () => {
    test('starts playback from the play button while nothing is playing', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      await fireEvent.press(getByTestId('icon-play').parent!.parent!);
      expect(mockOnToggleListen).toHaveBeenCalledTimes(1);
    });

    // The MiniPlayer owns stop once this article plays; a second stop up here
    // duplicated it on the same screen.
    test.each([
      ['playing', { isListening: true, isListenLoading: false }],
      ['loading', { isListening: false, isListenLoading: true }],
    ])('leaves no listen control in the header while this article is %s', async (_state, flags) => {
      const { queryByTestId, getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
          {...flags}
        />,
      );

      expect(queryByTestId('icon-play')).toBeNull();
      expect(queryByTestId('icon-stop')).toBeNull();
      // The bookmark toggle and the close button stay
      expect(getByTestId('icon-bookmark-outline')).toBeTruthy();
      expect(getByTestId('icon-close')).toBeTruthy();
    });
  });

  describe('Close Button', () => {
    test('calls onClose when close button is pressed', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      const closeIcon = getByTestId('icon-close');
      const pressable = closeIcon.parent?.parent;

      expect(pressable).not.toBeNull();
      await fireEvent.press(pressable!);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Bookmark button', () => {
    test('calls onToggleReadingList when bookmark button is pressed', async () => {
      const { getByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      const bookmarkIcon = getByTestId('icon-bookmark-outline');
      const pressable = bookmarkIcon.parent?.parent;

      expect(pressable).not.toBeNull();
      await fireEvent.press(pressable!);
      expect(mockOnToggleReadingList).toHaveBeenCalledTimes(1);
    });

    test('toggles bookmark icon optimistically on press', async () => {
      const { getByTestId, rerender, queryByTestId } = await render(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={false}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      // Initial state - outline
      expect(getByTestId('icon-bookmark-outline')).toBeTruthy();

      // Rerender with updated prop
      await rerender(
        <FloatingActionButtons
          arrival={arrived}
          isInReadingList={true}
          onToggleReadingList={mockOnToggleReadingList}
          onClose={mockOnClose}
          isListening={false}
          isListenLoading={false}
          onToggleListen={mockOnToggleListen}
          onTextOptions={mockOnTextOptions}
        />,
      );

      // Should now show filled bookmark
      expect(getByTestId('icon-bookmark')).toBeTruthy();
      expect(queryByTestId('icon-bookmark-outline')).toBeNull();
    });
  });
});
