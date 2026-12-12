/**
 * DictionaryWordRow Component Tests
 *
 * Tests the vocabulary word row: word rendering, tap-to-open, and swipe
 * actions (reset progress / remove).
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { fireEvent, render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { DictionaryWordRow } from '@/components/practice/DictionaryWordRow';
import { STRINGS } from '@/constants/strings';
import type { StudyWord } from '@/types/vocabulary.types';
import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { rootId, userId } from '@/__tests__/helpers/ids';
import type { UserId } from '@/types/branded.types';

// Use shared mock factories
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory({
    error: '#F44336',
    warning: '#FF9800',
    success: '#4CAF50',
  }),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

jest.mock('@/utils/layoutUtils', () => ({
  createAndroidRipple: () => ({ color: 'rgba(0,0,0,0.1)' }),
  createPadding: () => ({}),
}));

const mockClose = jest.fn();
const mockMount = jest.fn();

// Render the swipeable inline: children plus the right-actions panel, so the
// swipe action buttons are reachable without gesture simulation.
//
// This factory has to stand in for the WHOLE gesture-handler module, not just
// the swipeable. jest.config's moduleNameMapper key is a regex, so
// 'react-native-gesture-handler' matches the '/ReanimatedSwipeable' subpath too
// and both imports resolve to the same module — mocking one replaces the other.
// Anything the component imports from the package root (Pressable) must be
// re-exported here or it arrives undefined, which surfaces as the thoroughly
// unhelpful "Element type is invalid".
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const MockReact = require('react');
  const { View, Pressable } = require('react-native');
  const MockSwipeable = MockReact.forwardRef(
    (
      props: {
        children?: React.ReactNode;
        onSwipeableOpenStartDrag: () => void;
        onSwipeableClose: () => void;
        renderRightActions?: (
          progress: { value: number; get: () => number },
          drag: { value: number; get: () => number },
        ) => React.ReactNode;
      },
      ref: unknown,
    ) => {
      MockReact.useImperativeHandle(ref, () => {
        mockMount();
        return { close: mockClose };
      }, []);
      return MockReact.createElement(
        View,
        {
          onSwipeableOpenStartDrag: props.onSwipeableOpenStartDrag,
          onSwipeableClose: props.onSwipeableClose,
        },
        props.children,
        // The real signature passes shared values; the actions read `drag`.
        props.renderRightActions
          ? props.renderRightActions({ value: 0, get: () => 0 }, { value: 0, get: () => 0 })
          : null,
      );
    },
  );
  return { __esModule: true, default: MockSwipeable, Pressable };
});

describe('DictionaryWordRow', () => {
  const mockOnPress = jest.fn();
  const mockOnRemove = jest.fn();
  const mockOnResetProgress = jest.fn();

  const createMockWord = (overrides: Partial<StudyWord> = {}): StudyWord =>
    createTestWord({
      user_id: userId('user-123'),
      root_id: rootId(42),
      fsrs_state: 2,
      fsrs_stability: 5.0,
      fsrs_difficulty: 0.3,
      fsrs_due: '2024-01-01T00:00:00Z',
      fsrs_last_review: '2024-01-01T00:00:00Z',
      fsrs_reps: 5,
      fsrs_lapses: 1,
      fsrs_scheduled_days: 3,
      created_at: '2024-01-01T00:00:00Z',
      root: {
        id: 42,
        letters: 'كتب',
        meaning: 'to write',
        audio_url: 'https://example.com/audio.mp3',
        audio_url_en: 'https://example.com/audio_en.mp3',
      },
      ...overrides,
    });

  const renderRow = (
    word: StudyWord,
    sortField: 'difficulty' | 'strength' | 'recent' = 'difficulty',
  ) =>
    render(
      <DictionaryWordRow
        word={word}
        sortField={sortField}
        nowMs={Date.parse('2024-01-02T00:00:00Z')}
        onPress={mockOnPress}
        onRemove={mockOnRemove}
        onResetProgress={mockOnResetProgress}
      />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test('renders Arabic text from root', async () => {
      const { getByText } = await renderRow(createMockWord());
      expect(getByText('كتب')).toBeTruthy();
    });

    test('renders English meaning from root with capitalized first letter', async () => {
      const { getByText } = await renderRow(createMockWord());
      expect(getByText('To write')).toBeTruthy();
    });

    test('renders without crashing when root is missing', async () => {
      const { queryByText } = await renderRow(createMockWord({ root: undefined }));
      expect(queryByText('كتب')).toBeNull();
      expect(queryByText('To write')).toBeNull();
    });
  });

  describe('Row Press', () => {
    test('calls onPress with word when the row is pressed', async () => {
      const word = createMockWord();
      const { getByText } = await renderRow(word);

      await fireEvent.press(getByText('كتب'));

      expect(mockOnPress).toHaveBeenCalledWith(word);
    });
  });

  describe('Swipe Actions', () => {
    const swipeRow = (word: StudyWord, openRowRef: React.RefObject<(() => void) | null>) => (
      <DictionaryWordRow
        word={word}
        openRowRef={openRowRef}
        sortField="difficulty"
        nowMs={Date.parse('2024-01-02T00:00:00Z')}
        onPress={mockOnPress}
        onRemove={mockOnRemove}
        onResetProgress={mockOnResetProgress}
      />
    );

    test('a late close from the previous row leaves the new row in control', async () => {
      const openRowRef = React.createRef<() => void>();
      const { getByText } = await render(
        <>
          {swipeRow(createMockWord(), openRowRef)}
          {swipeRow(
            createMockWord({
              root_id: rootId(43),
              root: { ...createMockWord().root!, id: 43, letters: 'قرأ' },
            }),
            openRowRef,
          )}
        </>,
      );
      const first = getByText('كتب');
      const second = getByText('قرأ');
      await fireEvent(first, 'swipeableOpenStartDrag');
      await fireEvent.press(first);
      expect(mockOnPress).not.toHaveBeenCalled();
      await fireEvent(second, 'swipeableOpenStartDrag');
      expect(mockClose).toHaveBeenCalledTimes(1);
      await fireEvent(first, 'swipeableClose');
      openRowRef.current?.();
      expect(mockClose).toHaveBeenCalledTimes(2);
      await fireEvent(second, 'swipeableClose');
      expect(openRowRef.current).toBeNull();
      await fireEvent.press(second);
      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    test('recycling replaces only an active swipeable and the first tap opens the new word', async () => {
      const openRowRef = React.createRef<() => void>();
      const { getByText, rerender } = await render(swipeRow(createMockWord(), openRowRef));
      await rerender(swipeRow(createMockWord({ root_id: rootId(43) }), openRowRef));
      expect(mockMount).toHaveBeenCalledTimes(1);
      await fireEvent(getByText('كتب'), 'swipeableOpenStartDrag');
      const next = createMockWord({ root_id: rootId(44) });
      await rerender(swipeRow(next, openRowRef));
      expect(mockMount).toHaveBeenCalledTimes(2);
      expect(openRowRef.current).toBeNull();
      await fireEvent.press(getByText('كتب'));
      expect(mockOnPress).toHaveBeenCalledWith(next);
    });

    test('calls onResetProgress with word when reset action is pressed', async () => {
      const word = createMockWord();
      const { getByLabelText } = await renderRow(word);

      // Targeted by accessibility label, not the icon glyph: the actions are
      // plain icons in flush panels now, and the label is what a learner using
      // a screen reader actually gets.
      await fireEvent.press(getByLabelText('Reset progress'));

      expect(mockOnResetProgress).toHaveBeenCalledWith(word);
      expect(mockOnRemove).not.toHaveBeenCalled();
    });

    test('calls onRemove with word when remove action is pressed', async () => {
      const word = createMockWord();
      const { getByLabelText } = await renderRow(word);

      await fireEvent.press(getByLabelText('Remove from practice'));

      expect(mockOnRemove).toHaveBeenCalledWith(word);
      expect(mockOnResetProgress).not.toHaveBeenCalled();
    });
  });

  describe('Memoization', () => {
    test('renders consistently with same props', async () => {
      const word = createMockWord();
      const { toJSON, rerender } = await renderRow(word);
      const firstRender = JSON.stringify(toJSON());

      await rerender(
        <DictionaryWordRow
          word={word}
          sortField="difficulty"
          nowMs={Date.parse('2024-01-02T00:00:00Z')}
          onPress={mockOnPress}
          onRemove={mockOnRemove}
          onResetProgress={mockOnResetProgress}
        />,
      );
      const secondRender = JSON.stringify(toJSON());

      expect(firstRender).toBe(secondRender);
    });

    test('updates when word changes', async () => {
      const word1 = createMockWord({ root: { ...createMockWord().root!, letters: 'كتب' } });
      const word2 = createMockWord({ root: { ...createMockWord().root!, letters: 'قرأ' } });

      const { rerender, getByText, queryByText } = await renderRow(word1);
      expect(getByText('كتب')).toBeTruthy();

      await rerender(
        <DictionaryWordRow
          word={word2}
          sortField="difficulty"
          nowMs={Date.parse('2024-01-02T00:00:00Z')}
          onPress={mockOnPress}
          onRemove={mockOnRemove}
          onResetProgress={mockOnResetProgress}
        />,
      );
      expect(getByText('قرأ')).toBeTruthy();
      expect(queryByText('كتب')).toBeNull();
    });
  });

  /**
   * The row draws ONE magnitude — whichever the list is sorted by — but speaks
   * more than it draws, on purpose.
   *
   * Difficulty and horizon are properties of the word, true whatever the sort,
   * so they are always announced. Age is a property of the list's current
   * ORDER, so it is announced exactly while the meter is drawing it — otherwise
   * a screen reader hears a number that nothing on screen corresponds to.
   */
  test('offers both swipe actions on the focused word, without opening its detail screen', async () => {
    const word = createMockWord();
    const { getByLabelText } = await renderRow(word);
    const row = getByLabelText(/كتب/);
    expect(row).toHaveProp('accessibilityActions', [
      { name: 'reset', label: STRINGS.RESET_PROGRESS_ACTION },
      { name: 'remove', label: STRINGS.REMOVE_FROM_PRACTICE_ACTION },
    ]);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'reset' } });
    expect(mockOnResetProgress).toHaveBeenCalledWith(word);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
    expect(mockOnRemove).toHaveBeenCalledWith(word);
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  describe('Accessibility label', () => {
    // The action panels carry labels too; only the row's mentions the word.
    const labelFor = async (sortField: 'difficulty' | 'strength' | 'recent') => {
      const { getByLabelText } = await renderRow(createMockWord(), sortField);
      return String(getByLabelText(/كتب/).props.accessibilityLabel);
    };

    test.each(['difficulty', 'strength', 'recent'] as const)(
      'always speaks the word, its meaning, difficulty and horizon under %s',
      async sortField => {
        const label = await labelFor(sortField);
        expect(label).toContain('كتب');
        expect(label).toContain('To write');
        expect(label).toContain('Easy');
        expect(label).toContain('holds for');
      },
    );

    test('adds how long ago it was saved only under the Recent sort', async () => {
      expect(await labelFor('recent')).toContain('added');
      expect(await labelFor('difficulty')).not.toContain('added');
      expect(await labelFor('strength')).not.toContain('added');
    });

    test('says nothing about age when created_at cannot be read', async () => {
      const { getByLabelText } = await renderRow(
        createMockWord({ created_at: 'not-a-date' }),
        'recent',
      );
      const label = String(getByLabelText(/كتب/).props.accessibilityLabel);

      // Not "added  ago" — the clause is dropped whole.
      expect(label).not.toContain('added');
      expect(label).toContain('holds for');
    });
  });
});
