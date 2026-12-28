/**
 * WordDisplay Component Tests
 *
 * Tests word display for review flashcards.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import * as RN from 'react-native';
import { Pressable, Text } from 'react-native';

import { WordDisplay } from '@/components/review/WordDisplay';
import { STRINGS } from '@/constants/strings';

// Mock reanimated
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

// Mock theme hook
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory({
    arabicText: '#1a1a1a',
    shadow: '#000000',
    englishText: '#333333',
  }),
);

// Mock animations hook
jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

// Mock ThemedText
jest.mock('@/components/primitives/ThemedText', () => {
  const { Text } = require('react-native');
  const React = require('react');
  return {
    ThemedText: ({ children, type }: { children: React.ReactNode; type?: string }) =>
      React.createElement(Text, { testID: `text-${type || 'default'}` }, children),
  };
});

// Mock haptics
const mockLightFeedback = jest.fn();
const mockSelectionFeedback = jest.fn();
jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

// Mock ToastType enum
// Partial: the component's import graph (settingsSlice, via the Arabic font
// size hook) reads other enums at module init, so a whole-module stub breaks it.
jest.mock('@/types/enums', () => ({
  ...jest.requireActual<typeof import('@/types/enums')>('@/types/enums'),
  ToastType: {
    INFO: 'info',
  },
}));

describe('WordDisplay', () => {
  const mockOnWordPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test.each([1, 2])(
      'scrolls at text size %i, and the Arabic is the replay control',
      async fontScale => {
        const dimensions = jest
          .spyOn(RN, 'useWindowDimensions')
          .mockReturnValue({ width: 360, height: 640, scale: 2, fontScale });
        try {
          const { getByRole, getByTestId } = await render(
            <WordDisplay word="كتب" onWordPress={mockOnWordPress} />,
          );
          expect(getByTestId('review-word-scroll')).toBeTruthy();
          expect(getByRole('button', { name: 'كتب' }).props.accessibilityLanguage).toBe('ar');
        } finally {
          dimensions.mockRestore();
        }
      },
    );

    test('renders Arabic word', async () => {
      const { getByText } = await render(<WordDisplay word="كتب" />);

      expect(getByText('كتب')).toBeTruthy();
    });

    // WordDisplay no longer owns the meaning. It renders the shared top of both
    // card faces (word class + the Arabic hero) and hosts whatever that face
    // puts below it; the meaning is the answer face's content, so ReviewFlipCard
    // owns it. That split is what keeps the Arabic at an identical y on both
    // faces through the flip.
    test('renders face-specific children below the word', async () => {
      const { getByText } = await render(
        <WordDisplay word="كتب">
          <Text>To write</Text>
        </WordDisplay>,
      );

      expect(getByText('كتب')).toBeTruthy();
      expect(getByText('To write')).toBeTruthy();
    });

    test('renders only the word when no children are given', async () => {
      const { queryByText, getByText } = await render(<WordDisplay word="كتب" />);

      expect(getByText('كتب')).toBeTruthy();
      expect(queryByText('To write')).toBeNull();
    });

    test('renders the word class when the corpus knows one', async () => {
      const { getByText, queryByText } = await render(<WordDisplay word="كتب" wordType="Verb" />);

      expect(getByText('Verb')).toBeTruthy();
      // Optional by design: not every root has an example sentence to join.
      expect(queryByText('Noun')).toBeNull();
    });
  });

  // Note: Hesitation hint tests removed - hint functionality was replaced by
  // automatic hesitation detection (2-second threshold determines vague vs known)

  describe('Word Press Interaction', () => {
    test('calls onWordPress when word is pressed', async () => {
      const { getByText } = await render(<WordDisplay word="كتب" onWordPress={mockOnWordPress} />);

      await fireEvent.press(getByText('كتب'));

      expect(mockOnWordPress).toHaveBeenCalledTimes(1);
    });

    test('does not trigger haptic feedback when word is pressed', async () => {
      const { getByText } = await render(<WordDisplay word="كتب" onWordPress={mockOnWordPress} />);

      await fireEvent.press(getByText('كتب'));

      // Haptics removed for review interactions (2025 UX best practice)
      expect(mockLightFeedback).not.toHaveBeenCalled();
    });

    test('does not call onWordPress when not provided', async () => {
      const { getByText } = await render(<WordDisplay word="كتب" />);

      // Should not throw
      await fireEvent.press(getByText('كتب'));
      expect(mockOnWordPress).not.toHaveBeenCalled();
    });

    // The review card's question face reveals the answer on a tap. While the
    // microphone holds the audio session the word cannot replay, and letting
    // the tap fall through to that face ended the recall mid-answer.
    test('a held word swallows the tap: no replay, and nothing underneath fires', async () => {
      const mockFacePress = jest.fn();
      const { getByText } = await render(
        <Pressable onPress={mockFacePress}>
          <WordDisplay word="كتب" onWordPress={mockOnWordPress} holdWordPress />
        </Pressable>,
      );

      await fireEvent.press(getByText('كتب'));

      expect(mockOnWordPress).not.toHaveBeenCalled();
      expect(mockFacePress).not.toHaveBeenCalled();
    });

    test('a held word drops the replay hint', async () => {
      const { getByText, queryByHintText } = await render(
        <WordDisplay word="كتب" onWordPress={mockOnWordPress} holdWordPress />,
      );

      expect(getByText('كتب')).toBeTruthy();
      expect(queryByHintText(STRINGS.REPLAY_WORD_AUDIO)).toBeNull();
    });

    test('an unheld word announces its replay', async () => {
      const { getByHintText } = await render(
        <WordDisplay word="كتب" onWordPress={mockOnWordPress} />,
      );

      expect(getByHintText(STRINGS.REPLAY_WORD_AUDIO)).toBeTruthy();
    });
  });

  describe('Styling', () => {
    test('accepts custom style prop', async () => {
      const { toJSON } = await render(<WordDisplay word="كتب" style={{ marginTop: 20 }} />);

      const root = toJSON();
      expect(root).not.toBeNull();
      const style = Array.isArray(root) ? undefined : root?.props.style;
      expect(style).toEqual(expect.arrayContaining([{ marginTop: 20 }]));
    });
  });

  describe('Edge Cases', () => {
    test('handles empty word', async () => {
      const { getByTestId } = await render(<WordDisplay word="" />);

      expect(getByTestId('text-arabic').props.children).toBe('');
    });

    test('handles long Arabic word', async () => {
      const longWord = 'استغفرالله';
      const { getByText } = await render(<WordDisplay word={longWord} />);

      expect(getByText(longWord)).toBeTruthy();
    });

    test('handles long child content', async () => {
      const { getByText } = await render(
        <WordDisplay word="كتب">
          <Text>To write, to compose, to author a book</Text>
        </WordDisplay>,
      );

      expect(getByText('To write, to compose, to author a book')).toBeTruthy();
    });
  });
});
