/**
 * Reading to Dictionary Flow Integration Tests
 *
 * Tests the complete user journey from reading an article
 * to adding words to their personal dictionary/study list.
 *
 * Flow: Article View → Word Tap → Tooltip → Add to Study
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { createTestQueryClient } from '@/__tests__/helpers/testUtils';
import { useArticleData } from '@/hooks/articles/useArticleData';
import { useArticleWordInteractions } from '@/hooks/articles/useArticleWordInteractions';
import { useStudyWordMutations } from '@/hooks/articles/useStudyWordMutations';
import type { RootId } from '@/types/branded.types';
import type { SentenceWord, StudyWord } from '@/types/vocabulary.types';
import { articleId, rootId } from '@/__tests__/helpers/ids';

// Mock modules at top level
const mockGetArticleById = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const mockIsInReadingList = jest.fn(async (..._args: unknown[]) => false);
const mockGetStudyWords = jest.fn(async (..._args: unknown[]) => []);
const mockSetFSRSStudyRoot = jest.fn(async (..._args: unknown[]) => ({
  inStudyList: true,
  changed: true,
}));
const mockCheckAuthentication = jest.fn(async (..._args: unknown[]) => ({
  user: { id: mockUserId },
}));
const mockCanAddWord = jest.fn(async (..._args: unknown[]) => true);
const mockIncrementDailyWordCount = jest.fn(async (..._args: unknown[]) => true);
const mockDecrementDailyWordCount = jest.fn();
const mockDecrementIfAddedToday = jest.fn();
const mockGetEffectiveLimitInfo = jest.fn(async (..._args: unknown[]) => ({
  effective: 10,
  ceiling: 10,
  status: 'full',
}));
const mockShowToast = jest.fn();
const mockSelectionFeedback = jest.fn();

// Mock services
jest.mock('@/services/articles', () => ({
  articlesService: {
    getArticleById: (...args: unknown[]) => mockGetArticleById(...args),
  },
}));

jest.mock('@/services/bookmark', () => ({
  bookmarkService: {
    isInReadingList: (...args: unknown[]) => mockIsInReadingList(...args),
  },
}));

jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: {
    getStudyWords: () => mockGetStudyWords(),
    setFSRSStudyRoot: (...args: unknown[]) => mockSetFSRSStudyRoot(...args),
  },
}));

jest.mock('@/services/supabase', () => ({
  checkAuthentication: () => mockCheckAuthentication(),
}));

jest.mock('@/hooks/vocabulary', () => ({
  useDailyWordLimit: () => ({
    dailyWordLimit: 10,
    canAddWord: mockCanAddWord,
    incrementDailyWordCount: mockIncrementDailyWordCount,
    decrementDailyWordCount: mockDecrementDailyWordCount,
    decrementIfAddedToday: mockDecrementIfAddedToday,
    getEffectiveLimitInfo: mockGetEffectiveLimitInfo,
  }),
}));

jest.mock('@/components/providers', () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
}));

// Mock auth hook
const mockUserId = 'test-user-id';
jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({
    user: { id: mockUserId },
    isAuthenticated: true,
  }),
}));

// Mock theme colors
jest.mock('@/hooks/theme/useColors', () => ({
  useColors: () => ({
    tint: '#10B981',
    primary: '#10B981',
    secondary: '#6B7280',
    secondaryText: '#9CA3AF',
    warning: '#F59E0B',
    error: '#EF4444',
    success: '#10B981',
    info: '#3B82F6',
    accent: '#8B5CF6',
    violet: '#8B5CF6',
    indigo: '#6366F1',
    coral: '#F97316',
    text: '#1F2937',
    arabicText: '#1F2937',
    grammar: '#6B7280',
  }),
}));

describe('Reading to Dictionary Flow', () => {
  let queryClient: QueryClient;
  let mockStore: ReturnType<typeof setupTestStore>;

  // Sample test data
  const mockArticle = {
    id: 1,
    title: 'Test Article',
    article_sentences: [
      {
        id: 101,
        position: 1,
        sentence_words: [
          {
            id: 1001,
            position: 1,
            word_form: 'كتاب',
            english: 'book',
            root_id: 501,
            root: { id: 501, letters: 'ك-ت-ب', meaning: 'book', audio_url: '', audio_url_en: '' },
          },
          {
            id: 1002,
            position: 2,
            word_form: 'جميل',
            english: 'beautiful',
            root_id: 502,
            root: 'ج-م-ل',
          },
        ],
      },
    ],
  };

  const mockWord: SentenceWord = {
    id: 1001,
    position: 1,
    word_form: 'كتاب',
    english: 'book',
    root_id: rootId(501),
    word_type_id: 1,
    word_type: null,
    audio_url: null,
    difficulty_level: 1,
    grammar_note: null,
    root: { id: 501, letters: 'ك-ت-ب', meaning: 'book', audio_url: '', audio_url_en: '' },
    sentence_id: 101,
  };

  const mockLayout = {
    x: 100,
    y: 200,
    width: 50,
    height: 30,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = createTestQueryClient();
    mockStore = setupTestStore();

    // Default mock implementations
    mockGetArticleById.mockResolvedValue(mockArticle);
    mockIsInReadingList.mockResolvedValue(false);
    mockGetStudyWords.mockResolvedValue([]);
    mockSetFSRSStudyRoot.mockResolvedValue({ inStudyList: true, changed: true });
    mockCheckAuthentication.mockResolvedValue({ user: { id: mockUserId } });
    mockCanAddWord.mockResolvedValue(true);
    mockIncrementDailyWordCount.mockResolvedValue(true);
    mockGetEffectiveLimitInfo.mockResolvedValue({ effective: 10, ceiling: 10, status: 'full' });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={mockStore}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </Provider>
  );

  describe('Article Data Loading', () => {
    test('loads article with sentences and words', async () => {
      const { result } = await renderHook(() => useArticleData(articleId(1), mockUserId), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.isLoadingArticle).toBeFalsy();
      });

      expect(result.current.article).toBeDefined();
      expect(result.current.sortedSentences.length).toBeGreaterThan(0);
    });

    test('creates sentence words map with color analysis', async () => {
      const { result } = await renderHook(() => useArticleData(articleId(1), mockUserId), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.sentenceWordsMap.size).toBeGreaterThan(0);
      });

      // Check that words have color segments computed
      const sentenceWords = result.current.sentenceWordsMap.get(101);
      expect(sentenceWords).toBeDefined();
      expect(sentenceWords?.[0]).toHaveProperty('coloredSegments');
    });

    test('provides selected word IDs from study words', async () => {
      // Set up study words in cache
      const studyWords: StudyWord[] = [{ root_id: 501 } as StudyWord];
      queryClient.setQueryData(['fsrs-words', mockUserId], studyWords);

      const { result } = await renderHook(() => useArticleData(articleId(1), mockUserId), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.isLoadingArticle).toBeFalsy();
      });

      expect(result.current.selectedWordIds.has(501)).toBeTruthy();
    });
  });

  describe('Word Interactions', () => {
    test('shows tooltip when word is pressed (tooltip-first)', async () => {
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            showTooltipFirst: true,
          }),
        { wrapper },
      );

      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      expect(result.current.activeTooltip).not.toBeNull();
      expect(result.current.activeTooltip?.word.id).toBe(mockWord.id);
    });

    test('closes tooltip when same word is pressed again (tooltip-first)', async () => {
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            showTooltipFirst: true,
          }),
        { wrapper },
      );

      // First press - opens tooltip
      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      expect(result.current.activeTooltip).not.toBeNull();

      // Second press - closes tooltip
      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      expect(result.current.activeTooltip).toBeNull();
    });

    test('opens word details modal from tooltip (tooltip-first)', async () => {
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            showTooltipFirst: true,
          }),
        { wrapper },
      );

      // Open tooltip first
      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      // Open word details from tooltip
      await act(async () => {
        result.current.handleOpenWordDetails();
      });

      // Tooltip should be closed, modal should have word data
      expect(result.current.activeTooltip).toBeNull();
      expect(result.current.wordDetailsModal.isVisible).toBeTruthy();
      expect(result.current.wordDetailsModal.data?.id).toBe(mockWord.id);
    });

    test('closes tooltip on scroll (tooltip-first)', async () => {
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            showTooltipFirst: true,
          }),
        { wrapper },
      );

      // Open tooltip
      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      expect(result.current.activeTooltip).not.toBeNull();

      // Simulate scroll
      await act(async () => {
        result.current.closeTooltipOnScroll();
      });

      expect(result.current.activeTooltip).toBeNull();
    });
  });

  describe('Adding Words to Study List', () => {
    test('adds word to study list without firing a second press haptic', async () => {
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
          }),
        { wrapper },
      );

      let addResult: boolean;
      await act(async () => {
        addResult = await result.current.handleAddWordToStudy(mockWord);
      });

      expect(addResult!).toBeTruthy();
      // The haptic belongs to the press, which each caller fires for itself (the
      // word sheet a selection tick, long-press a medium one). This hook firing
      // one too made a single save buzz twice.
      const { selectionFeedback } = require('@/utils/haptics');
      expect(selectionFeedback).not.toHaveBeenCalled();
      expect(mockHandleRootPress).toHaveBeenCalledWith(mockWord.root_id, undefined, undefined);
    });

    test('updates local study state optimistically', async () => {
      // handleRootPress is the boundary to the real useStudyWordMutations
      // mutation, whose onMutate writes the optimistic value straight into
      // the fsrs-words cache — the mock here does the same to stand in for
      // it, since isRootInStudyList now reads that cache reactively.
      const mockHandleRootPress = jest.fn(
        async (rootId: number, _intent?: unknown, _options?: unknown) => {
          queryClient.setQueryData(['fsrs-words', mockUserId], (old: StudyWord[] = []) => [
            ...old,
            { root_id: rootId } as StudyWord,
          ]);
          return true;
        },
      );
      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
          }),
        { wrapper },
      );

      await act(async () => {
        await result.current.handleAddWordToStudy(mockWord);
      });

      // After adding, the word should show as in study list via the cache
      // Open the word details to check isInStudyList
      await act(async () => {
        result.current.wordDetailsModal.open(mockWord);
      });

      await waitFor(() => {
        expect(result.current.isInStudyList).toBeTruthy();
      });
    });

    test('calls refetchStudyWords callback after adding', async () => {
      const mockRefetch = jest.fn(async (..._args: unknown[]) => {});
      const mockHandleRootPress = jest.fn<
        (rootId: unknown, intent?: unknown, options?: unknown) => Promise<boolean>
      >(async () => true);

      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            refetchStudyWords: mockRefetch,
          }),
        { wrapper },
      );

      await act(async () => {
        await result.current.handleAddWordToStudy(mockWord);
      });

      expect(mockRefetch).toHaveBeenCalled();
    });
  });

  describe('Study Word Mutations Integration', () => {
    test('handleRootPress toggles word study status', async () => {
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let toggleResult: boolean | undefined;
      await act(async () => {
        toggleResult = await result.current.handleRootPress(501 as RootId);
      });

      expect(toggleResult).toBeTruthy();
      expect(mockSetFSRSStudyRoot).toHaveBeenCalledWith(
        mockUserId,
        501,
        undefined,
        expect.objectContaining({ managed: true }),
      );
    });

    test('respects daily word limit when adding new words', async () => {
      mockCanAddWord.mockResolvedValue(false);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(501 as RootId, 'add');
      });

      expect(mockShowToast).toHaveBeenCalled();
      expect(mockSetFSRSStudyRoot).not.toHaveBeenCalled();
    });

    test('allows removing words even when at daily limit', async () => {
      // Set up word as already in study list
      queryClient.setQueryData(['fsrs-words', mockUserId], [{ root_id: 501 }]);
      mockCanAddWord.mockResolvedValue(false);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(501 as RootId);
      });

      // Should allow removal even at limit
      expect(mockSetFSRSStudyRoot).toHaveBeenCalled();
    });
  });

  describe('Full User Journey', () => {
    test('complete flow: tap word → view details → add to study', async () => {
      const mockHandleRootPress = jest.fn(
        async (rootId: number, _intent?: unknown, _options?: unknown) => {
          queryClient.setQueryData(['fsrs-words', mockUserId], (old: StudyWord[] = []) => [
            ...old,
            { root_id: rootId } as StudyWord,
          ]);
          return true;
        },
      );

      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
            showTooltipFirst: true,
          }),
        { wrapper },
      );

      // Step 1: Tap on a word to show tooltip
      await act(async () => {
        result.current.handleWordPress(mockWord, mockLayout);
      });

      expect(result.current.activeTooltip).not.toBeNull();

      // Step 2: Open word details modal
      await act(async () => {
        result.current.handleOpenWordDetails();
      });

      expect(result.current.wordDetailsModal.isVisible).toBeTruthy();

      // Step 3: Add word to study list
      await act(async () => {
        await result.current.handleAddWordToStudy(mockWord);
      });

      expect(mockHandleRootPress).toHaveBeenCalledWith(mockWord.root_id, undefined, undefined);
      await waitFor(() => {
        expect(result.current.isInStudyList).toBeTruthy();
      });
    });

    test('flow handles word already in study list', async () => {
      // Set up word as already in study list
      queryClient.setQueryData(['fsrs-words', mockUserId], [{ root_id: 501 }]);

      const mockHandleRootPress = jest.fn(
        async (rootId: number, _intent?: unknown, _options?: unknown) => {
          queryClient.setQueryData(['fsrs-words', mockUserId], (old: StudyWord[] = []) =>
            old.filter(w => w.root_id !== rootId),
          );
          return false; // Returns false when removing
        },
      );

      const { result } = await renderHook(
        () =>
          useArticleWordInteractions({
            handleRootPress: mockHandleRootPress,
          }),
        { wrapper },
      );

      // Open word details
      await act(async () => {
        result.current.wordDetailsModal.open(mockWord);
      });

      // Should show as already in study list (from cache)
      expect(result.current.isInStudyList).toBeTruthy();

      // Toggle should remove it
      await act(async () => {
        await result.current.handleAddWordToStudy(mockWord);
      });

      // After removal, the shared cache should show it as not in study list
      await waitFor(() => {
        expect(result.current.isInStudyList).toBeFalsy();
      });
    });
  });
});
