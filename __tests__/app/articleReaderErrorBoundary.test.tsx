/**
 * The article reader's route-level error boundary.
 *
 * The reader is a `fullScreenModal` with its swipe-down exit turned off, so on
 * iOS the only way out is its close button — and that button lived inside the
 * content that threw. The old inner boundary drew a text-only message there:
 * no retry, no close, nothing to tap. The route's own `ErrorBoundary` now draws
 * the screen fallback (with Refresh) beside a close button of its own.
 */

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';
import { createExternalStore } from '@/utils/createExternalStore';
import type { ArticleSentenceProps } from '@/components/article/ArticleSentence';
import type { SentenceWord } from '@/types/vocabulary.types';

const mockCanDismiss = jest.fn<() => boolean>();
const mockDismiss = jest.fn();
const mockReplace = jest.fn();
const mockCompleteTutorial = jest.fn();
const mockGuidedSave = jest.fn();
const mockToggle = jest.fn();
const mockSelected = createExternalStore(new Set<number>());
const mockSentence = jest.fn<(props: ArticleSentenceProps) => void>();
const mockWord = { id: 1, root_id: 9, sentence_id: 1 } as SentenceWord;
const mockReader = {
  article: { id: 1, author: { name: 'Author' } },
  sortedSentences: [{ id: 1 }],
  sentenceWordsMap: new Map([[1, [mockWord]]]),
  wordDetailsModal: {},
  handleWordLongPress: mockToggle,
};

jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ session: null }) }));
jest.mock('@/hooks/review/useNotificationPriming', () => ({
  useFirstWordNotificationPriming: () => ({}),
}));
jest.mock('@/hooks/onboarding/useReaderSave', () => ({
  usePendingReaderSave: () => null,
  beginReaderSave: (...args: unknown[]) => mockGuidedSave(...args),
}));

jest.mock('@/components/auth/SaveWordGate', () => ({ SaveWordGate: () => null }));

jest.mock('expo-router', () => ({
  router: {
    canDismiss: () => mockCanDismiss(),
    dismiss: (...args: unknown[]) => mockDismiss(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
  },
  useLocalSearchParams: () => ({ id: '1' }),
  useNavigation: () => ({ setOptions: jest.fn() }),
}));

// The route module also builds the whole reader; only the two pieces the
// boundary draws are real here.
jest.mock('@/components/article', () => {
  const { Pressable, Text } = require('react-native');
  return {
    ArticleContent: ({
      renderSentenceItem,
    }: {
      renderSentenceItem: (row: unknown) => React.ReactNode;
    }) => renderSentenceItem({ item: mockReader.sortedSentences[0], index: 0 }),
    ArticleSentence: (props: ArticleSentenceProps) => {
      mockSentence(props);
      return null;
    },
    FloatingActionButtons: () => null,
    ReaderTextSheet: () => null,
    WordDetailsBottomSheet: () => null,
    WordTooltip: () => null,
    ReaderCloseButton: ({ onClose }: { onClose: () => void }) => (
      <Pressable accessibilityRole="button" onPress={onClose}>
        <Text>close reader</Text>
      </Pressable>
    ),
  };
});

jest.mock('@/components/audio', () => ({
  AudioErrorBoundary: ({ children }: { children: React.ReactNode }) => children,
  GlobalMiniPlayer: () => null,
}));

jest.mock('@/components/common', () => {
  const { Pressable, Text, View } = require('react-native');
  return {
    EmptyState: () => null,
    ErrorState: () => null,
    LoadingState: () => null,
    ScreenErrorFallback: ({ retry }: { retry: () => Promise<void> }) => (
      <View>
        <Text>fallback</Text>
        <Pressable accessibilityRole="button" onPress={() => void retry()}>
          <Text>refresh</Text>
        </Pressable>
      </View>
    ),
  };
});

jest.mock('@/components/providers', () => ({
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
  useToast: () => ({ showToast: jest.fn() }),
  useTutorialContext: () => ({
    shouldShowTutorial: () => false,
    completeTutorial: mockCompleteTutorial,
  }),
}));

jest.mock('@/hooks/articles/useArticleListen', () => ({ useArticleListen: () => ({}) }));
jest.mock('@/hooks/articles/useWordNotes', () => ({
  useWordNotes: () => ({
    mode: 'full',
    text: undefined,
    notesOf: () => undefined,
    isEnglishShown: () => false,
    toggleEnglish: jest.fn(),
  }),
}));
jest.mock('@/hooks/articles/useArticleScreen', () => ({
  useArticleScreen: () => ({ ...mockReader, selectedWordIds: mockSelected.useValue() }),
}));
jest.mock('@/hooks/articles/useReaderKeepAwake', () => ({ useReaderKeepAwake: jest.fn() }));
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

import ArticleScreen, { ErrorBoundary } from '@/app/article/[id]';
import { ROUTE_PATHS } from '@/constants/routes';

const renderBoundary = async (retry = jest.fn(() => Promise.resolve())) => {
  await render(<ErrorBoundary error={new Error('render failed')} retry={retry} />);
  return retry;
};

describe('article reader ErrorBoundary', () => {
  beforeEach(() => {
    mockCanDismiss.mockReturnValue(true);
  });

  test('draws the screen fallback and a way out', async () => {
    await renderBoundary();

    expect(screen.getByText('fallback')).toBeOnTheScreen();
    expect(screen.getByText('close reader')).toBeOnTheScreen();
  });

  test('Refresh renders the reader again', async () => {
    const retry = await renderBoundary();

    await fireEvent.press(screen.getByText('refresh'));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('close dismisses the modal back to what presented it', async () => {
    await renderBoundary();

    await fireEvent.press(screen.getByText('close reader'));

    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('close lands on Explore when nothing presented the reader (cold deep link)', async () => {
    mockCanDismiss.mockReturnValue(false);
    await renderBoundary();

    await fireEvent.press(screen.getByText('close reader'));

    expect(mockDismiss).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
  });
});

test('a recycled sentence keeps its long press handler and sees the latest guest selection', async () => {
  await render(<ArticleScreen />);
  const handler = mockSentence.mock.lastCall![0].onWordLongPress!;
  handler(mockWord);
  expect(mockGuidedSave).toHaveBeenCalledTimes(1);

  await act(() => mockSelected.set(new Set([9])));
  expect(mockSentence.mock.lastCall![0].selectedRootIds?.has(9)).toBe(true);
  expect(mockSentence.mock.lastCall![0].onWordLongPress).toBe(handler);
  handler(mockWord);
  expect(mockToggle).toHaveBeenCalledWith(mockWord);
  expect(mockGuidedSave).toHaveBeenCalledTimes(1);

  await act(() => mockSelected.set(new Set()));
  expect(mockSentence.mock.lastCall![0].onWordLongPress).toBe(handler);
  handler(mockWord);
  expect(mockGuidedSave).toHaveBeenCalledTimes(2);
});
