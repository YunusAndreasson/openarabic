/**
 * useArticleScreen Hook Tests
 *
 * Tests the main article screen orchestration hook which manages:
 * - Article data fetching and loading states
 * - Reading progress tracking with debouncing
 * - Scroll management and auto-scroll to last position
 * - Word interactions (tooltips, modal, study list)
 * - Reading list (bookmarks) toggle
 * - Navigation and cleanup
 * - Completion detection and locking
 *
 * Modern Jest 30 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 * - Note: No test.concurrent() - tests share mock state and need isolation
 */

// Mock dependencies BEFORE imports
jest.mock('expo-router', () => ({
  router: {
    canGoBack: jest.fn(),
    canDismiss: jest.fn(),
    back: jest.fn(),
    dismiss: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  },
}));
jest.mock('@/hooks/auth/useAuth');
jest.mock('@/hooks/articles/useArticleData');
jest.mock('@/hooks/articles/useReadingListMutations');
jest.mock('@/hooks/articles/useStudyWordMutations');
jest.mock('@/hooks/articles/useArticleWordInteractions');
jest.mock('@/hooks/articles/useReadingProgress');
jest.mock('@/utils/audioUtils');
jest.mock('@/utils/errorHandling');
jest.mock('@/utils/haptics');
// The hook reads the word-tap preference from Redux; stub the selector so the
jest.mock('@/services/analytics', () => ({ analytics: { track: jest.fn() } }));

// test doesn't need a store Provider (default: tooltip-first off).
jest.mock('@/store/hooks', () => ({
  useAppSelectorShallow: jest.fn((..._args: unknown[]) => false),
}));

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';

import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { useArticleScreen } from '@/hooks/articles/useArticleScreen';
import { analytics } from '@/services/analytics';
import type { ArticleId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import type { Tables } from '@/types/database.types';
import { createSentenceMock } from '@/__tests__/helpers/serviceMocks';

const { router } = require('expo-router');
const { useAuth } = require('@/hooks/auth/useAuth');
const { useArticleData } = require('@/hooks/articles/useArticleData');
const { useReadingListMutations } = require('@/hooks/articles/useReadingListMutations');
const { useStudyWordMutations } = require('@/hooks/articles/useStudyWordMutations');
const { useArticleWordInteractions } = require('@/hooks/articles/useArticleWordInteractions');
const { useReadingProgress } = require('@/hooks/articles/useReadingProgress');
const { stopNonPlaylistAudioSafely } = require('@/utils/audioUtils');
const { handleError } = require('@/utils/errorHandling');
const { selectionFeedback } = require('@/utils/haptics');

// Helper to create mock article
function createMockArticle(overrides: Partial<Tables<'articles'>> = {}): Tables<'articles'> {
  return {
    id: 1 as ArticleId,
    title: 'Test Article',
    source: 'Test Source',
    source_url: 'https://example.com',
    readability_score: 5,
    created_at: new Date().toISOString(),
    published: true,
    book: null,
    audio_url_bilingual: null,
    content_hash: 'test-hash',
    updated_at: new Date().toISOString(),
    category: 'test',
    ...overrides,
  } as Tables<'articles'>;
}

// Helper to create mock sentences
function createMockSentences(count: number): Tables<'article_sentences'>[] {
  return Array.from({ length: count }, (_, i) =>
    createSentenceMock({
      id: i + 1,
      article_id: 1,
      position: i,
      arabic: `Arabic sentence ${i}`,
      english: `English sentence ${i}`,
    }),
  );
}

describe('useArticleScreen Hook', () => {
  const mockShowToast = jest.fn();
  const mockUpdateProgress = jest.fn();
  const mockHandleToggleReadingList = jest.fn(async (..._args: unknown[]) => true);
  const mockHandleRootPress = jest.fn();
  const mockHandleWordPress = jest.fn();
  const mockHandleCloseTooltip = jest.fn();
  const mockHandleBackgroundPress = jest.fn();
  const mockHandleOpenWordDetails = jest.fn();
  const mockHandleAddWordToStudy = jest.fn();
  const mockCloseTooltipOnScroll = jest.fn();
  const mockRefetchStudyWords = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock AppState.addEventListener to return subscription with remove method
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({
      remove: jest.fn(),
    } as any);

    // Default mock implementations
    jest.mocked(useAuth).mockReturnValue({
      user: { id: 'test-user' },
    } as any);

    jest.mocked(useArticleData).mockReturnValue({
      article: createMockArticle(),
      isLoadingArticle: false,
      sortedSentences: createMockSentences(10),
      sentenceWordsMap: new Map(),
      refetchStudyWords: mockRefetchStudyWords,
      isInReadingList: false,
    } as any);

    jest.mocked(useReadingListMutations).mockReturnValue({
      handleToggleReadingList: mockHandleToggleReadingList,
    } as any);
    mockHandleToggleReadingList.mockResolvedValue(true);

    jest.mocked(useStudyWordMutations).mockReturnValue({
      handleRootPress: mockHandleRootPress,
    } as any);

    jest.mocked(useArticleWordInteractions).mockReturnValue({
      activeTooltip: null,
      wordDetailsModal: { isOpen: false, rootId: null },
      isInStudyList: jest.fn(),
      handleWordPress: mockHandleWordPress,
      handleCloseTooltip: mockHandleCloseTooltip,
      handleBackgroundPress: mockHandleBackgroundPress,
      handleOpenWordDetails: mockHandleOpenWordDetails,
      handleAddWordToStudy: mockHandleAddWordToStudy,
      closeTooltipOnScroll: mockCloseTooltipOnScroll,
    } as any);

    jest.mocked(useReadingProgress).mockReturnValue({
      updateProgress: mockUpdateProgress,
      scheduleProgressUpdate: mockUpdateProgress,
      isInitialProgressReady: true,
      initialLastSentenceRead: 0,
      hadExistingProgressOnMount: false,
    } as any);

    jest.mocked(router.canDismiss).mockReturnValue(true);
    jest.mocked(router.dismiss).mockImplementation(jest.fn());
    jest.mocked(router.push).mockImplementation(jest.fn());
    jest.mocked(stopNonPlaylistAudioSafely).mockResolvedValue(undefined);
    jest.mocked(handleError).mockImplementation(jest.fn());
    jest.mocked(selectionFeedback).mockImplementation(jest.fn());
  });

  describe('Initialization & Setup', () => {
    test('parses valid article ID correctly', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '42',
          showToast: mockShowToast,
        }),
      );

      // Should have parsed article data
      expect(result.current.article).toBeDefined();
      expect(result.current.article?.id).toBe(1);
    });

    test('handles invalid article ID', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: 'invalid',
          showToast: mockShowToast,
        }),
      );

      // Should call useArticleData with undefined
      expect(useArticleData).toHaveBeenCalledWith(undefined, 'test-user');
    });

    test('handles empty article ID', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '',
          showToast: mockShowToast,
        }),
      );

      expect(useArticleData).toHaveBeenCalledWith(undefined, 'test-user');
    });

    test('initializes with loading state', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: null,
        isLoadingArticle: true,
        sortedSentences: [],
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.isLoadingArticle).toBeTruthy();
      expect(result.current.article).toBeNull();
    });

    test('initializes with article data', async () => {
      const mockArticle = createMockArticle({ id: 123 as ArticleId, title: 'My Article' });

      jest.mocked(useArticleData).mockReturnValue({
        article: mockArticle,
        isLoadingArticle: false,
        sortedSentences: createMockSentences(5),
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: true,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '123',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.article).toBe(mockArticle);
      expect(result.current.isInReadingList).toBeTruthy();
      expect(result.current.sortedSentences).toHaveLength(5);
    });

    test('Article Viewed says what opened the reader; saves are counted as from the article', async () => {
      const mockArticle = createMockArticle({ id: 123 as ArticleId, title: 'My Article' });
      jest.mocked(useArticleData).mockReturnValue({
        article: mockArticle,
        isLoadingArticle: false,
        sortedSentences: createMockSentences(1),
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false,
      } as any);
      const onFirstWordSaved = jest.fn();

      await renderHook(() =>
        useArticleScreen({
          id: '123',
          showToast: mockShowToast,
          source: 'intro_cta',
          onFirstWordSaved,
        }),
      );

      expect(analytics.track).toHaveBeenCalledWith(ANALYTICS_EVENTS.ARTICLE_VIEWED, {
        article_id: 123,
        source: 'intro_cta',
      });
      expect(useStudyWordMutations).toHaveBeenCalledWith(expect.any(Function), {
        source: 'article',
        onFirstWordSaved,
      });
    });

    test('handles undefined user', async () => {
      jest.mocked(useAuth).mockReturnValue({
        user: undefined,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      // Should call useArticleData with undefined userId
      expect(useArticleData).toHaveBeenCalledWith(1, undefined);
    });
  });

  describe('Reading List Toggle', () => {
    test('toggles reading list and shows toast', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleToggleReadingListWithFeedback();
      });

      expect(mockHandleToggleReadingList).toHaveBeenCalledWith(
        1,
        false,
        expect.objectContaining({ id: 1 }),
      );
      expect(mockShowToast).toHaveBeenCalledWith(expect.any(String), 3000, ToastType.SUCCESS);
      // The button that calls this fires the press haptic; a second one here
      // would buzz the same decision twice.
      expect(selectionFeedback).not.toHaveBeenCalled();
    });

    test('does not toggle without article ID', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: null,
        isLoadingArticle: false,
        sortedSentences: [],
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: 'invalid',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleToggleReadingListWithFeedback();
      });

      expect(mockHandleToggleReadingList).not.toHaveBeenCalled();
      expect(mockShowToast).not.toHaveBeenCalled();
    });

    test('shows correct toast when adding to reading list', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: createMockArticle(),
        isLoadingArticle: false,
        sortedSentences: createMockSentences(10),
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false, // Not in list
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleToggleReadingListWithFeedback();
      });

      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('Read later'),
        3000,
        ToastType.SUCCESS,
      );
    });

    test('shows correct toast when removing from reading list', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: createMockArticle(),
        isLoadingArticle: false,
        sortedSentences: createMockSentences(10),
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: true, // In list
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleToggleReadingListWithFeedback();
      });

      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('Removed'),
        3000,
        ToastType.INFO,
      );
    });

    test('does not show a success toast when the mutation fails', async () => {
      mockHandleToggleReadingList.mockResolvedValue(false);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleToggleReadingListWithFeedback();
      });

      expect(mockShowToast).not.toHaveBeenCalled();
    });
  });

  describe('Navigation & Close', () => {
    test('closes article and dismisses modal when router can dismiss', async () => {
      jest.mocked(router.canDismiss).mockReturnValue(true);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleClose();
      });

      expect(stopNonPlaylistAudioSafely).toHaveBeenCalledWith(true);
      expect(router.dismiss).toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    test('replaces itself with the explore tab when it is the only screen', async () => {
      // A cold deep link into the reader: nothing to dismiss to. Pushing the tab
      // left the reader in history underneath it.
      jest.mocked(router.canDismiss).mockReturnValue(false);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(async () => {
        await result.current.handleClose();
      });

      expect(stopNonPlaylistAudioSafely).toHaveBeenCalledWith(true);
      expect(router.dismiss).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
      expect(router.replace).toHaveBeenCalledWith('/(tabs)/explore');
    });

    test('handles audio stop error gracefully', async () => {
      const error = new Error('Audio stop failed');
      jest.mocked(stopNonPlaylistAudioSafely).mockRejectedValueOnce(error);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      // Should not throw - error is handled internally
      await expect(
        act(async () => {
          await result.current.handleClose();
        }),
      ).resolves.not.toThrow();

      expect(handleError).toHaveBeenCalledWith(error, expect.any(Object));
      expect(router.dismiss).toHaveBeenCalled(); // Should still navigate
    });
  });

  describe('Scroll Handling', () => {
    test('closes tooltip on scroll', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.handleScroll({} as any);
      });

      expect(mockCloseTooltipOnScroll).toHaveBeenCalled();
    });

    test('handleScrollEnd is a no-op', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      // Should not throw
      expect(() => result.current.handleScrollEnd()).not.toThrow();
    });

    test('handleFlashListLoad sets ready state', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.handleFlashListLoad();
      });

      // Should not throw and should mark FlashList as ready
      expect(() => result.current.handleFlashListLoad()).not.toThrow();
    });
  });

  describe('Viewable Items & Reading Progress', () => {
    test('schedules progress from viewable items without screen state', async () => {
      let renderCount = 0;
      const { result } = await renderHook(() => {
        renderCount += 1;
        return useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        });
      });

      // Mark FlashList as ready and enable progress updates
      await act(() => {
        result.current.handleFlashListLoad();
      });

      const viewableItems = [
        {
          index: 1, // FlashList v2 ViewToken.index indexes props.data directly
          isViewable: true,
          item: {} as any,
        },
      ];

      await act(() => {
        result.current.handleViewableItemsChanged({ viewableItems } as any);
      });

      expect(mockUpdateProgress).toHaveBeenCalledWith(1);
      expect(renderCount).toBe(2); // initial render + mounted effects only
    });

    test('ignores viewable items with no items', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.handleViewableItemsChanged({ viewableItems: [] } as any);
      });

      expect(mockUpdateProgress).not.toHaveBeenCalled();
    });

    test('accepts index 0 as the first sentence and tracks the highest visible', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.handleFlashListLoad();
      });

      const viewableItems = [
        {
          index: 0, // First sentence (the header renders outside the data collection in v2)
          isViewable: true,
          item: {} as any,
        },
        {
          index: 2,
          isViewable: true,
          item: {} as any,
        },
      ];

      await act(() => {
        result.current.handleViewableItemsChanged({ viewableItems } as any);
      });

      expect(mockUpdateProgress).toHaveBeenCalledWith(2);
    });
  });

  describe('Word Interactions', () => {
    test('exposes word interaction handlers', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.handleWordPress).toBe(mockHandleWordPress);
      expect(result.current.handleCloseTooltip).toBe(mockHandleCloseTooltip);
      expect(result.current.handleBackgroundPress).toBe(mockHandleBackgroundPress);
      expect(result.current.handleOpenWordDetails).toBe(mockHandleOpenWordDetails);
      expect(result.current.handleAddWordToStudy).toBe(mockHandleAddWordToStudy);
    });

    test('exposes word interaction state', async () => {
      jest.mocked(useArticleWordInteractions).mockReturnValue({
        activeTooltip: { rootId: 123, position: { x: 0, y: 0 } },
        wordDetailsModal: { isOpen: true, rootId: 456 },
        isInStudyList: jest.fn(),
        handleWordPress: mockHandleWordPress,
        handleCloseTooltip: mockHandleCloseTooltip,
        handleBackgroundPress: mockHandleBackgroundPress,
        handleOpenWordDetails: mockHandleOpenWordDetails,
        handleAddWordToStudy: mockHandleAddWordToStudy,
        closeTooltipOnScroll: mockCloseTooltipOnScroll,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.activeTooltip).toEqual({ rootId: 123, position: { x: 0, y: 0 } });
      expect(result.current.wordDetailsModal).toEqual({ isOpen: true, rootId: 456 });
    });
  });

  describe('Cleanup & Effects', () => {
    test('stops audio on unmount', async () => {
      const { unmount } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await unmount();

      // Playlist-mode audio persists (MiniPlayer owns it) — only word-preview audio stops
      expect(stopNonPlaylistAudioSafely).toHaveBeenCalled();
    });

    test('refetches study words on app state change to active', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      // Simulate app state change
      const subscription = (
        AppState.addEventListener as jest.Mock<
          (type: string, listener: (state: string) => void) => unknown
        >
      ).mock.calls[0][1];

      await act(async () => {
        await subscription('active');
      });

      expect(mockRefetchStudyWords).toHaveBeenCalled();
    });

    test('does not refetch when app state is not active', async () => {
      await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      const subscription = (
        AppState.addEventListener as jest.Mock<
          (type: string, listener: (state: string) => void) => unknown
        >
      ).mock.calls[0][1];

      await act(async () => {
        await subscription('background');
      });

      expect(mockRefetchStudyWords).not.toHaveBeenCalled();
    });

    test('cleans up app state subscription on unmount', async () => {
      const mockRemove = jest.fn();

      jest.mocked(AppState.addEventListener as jest.Mock).mockReturnValue({
        remove: mockRemove,
      });

      const { unmount } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await unmount();

      expect(mockRemove).toHaveBeenCalled();
    });

    test('does not set up app state listener without user', async () => {
      jest.mocked(useAuth).mockReturnValue({
        user: undefined,
      } as any);

      jest.mocked(AppState.addEventListener as jest.Mock).mockClear();

      await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      // Should not call addEventListener if no user
      expect(AppState.addEventListener).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    test('handles null article gracefully', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: null,
        isLoadingArticle: false,
        sortedSentences: [],
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.article).toBeNull();
      expect(result.current.sortedSentences).toEqual([]);
    });

    test('handles empty sentences array', async () => {
      jest.mocked(useArticleData).mockReturnValue({
        article: createMockArticle(),
        isLoadingArticle: false,
        sortedSentences: [],
        sentenceWordsMap: new Map(),
        refetchStudyWords: mockRefetchStudyWords,
        isInReadingList: false,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      expect(result.current.sortedSentences).toEqual([]);

      expect(() =>
        result.current.handleViewableItemsChanged({ viewableItems: [] } as any),
      ).not.toThrow();
    });

    test('waits two frames and restores the saved sentence below the floating toolbar', async () => {
      jest.mocked(useReadingProgress).mockReturnValue({
        updateProgress: mockUpdateProgress,
        scheduleProgressUpdate: mockUpdateProgress,
        isInitialProgressReady: true,
        initialLastSentenceRead: 5,
        hadExistingProgressOnMount: true,
      } as any);

      const scrollToIndex = jest.fn();
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.scrollViewRef.current = { scrollToIndex } as any;
        result.current.handleFlashListLoad();
      });

      expect(scrollToIndex).not.toHaveBeenCalled();

      await act(() => {
        jest.advanceTimersToNextFrame();
      });
      expect(scrollToIndex).not.toHaveBeenCalled();

      await act(() => {
        jest.advanceTimersToNextFrame();
      });
      expect(scrollToIndex).toHaveBeenCalledWith({
        index: 5,
        animated: true,
        viewPosition: 0,
        // The safe-area mock supplies 44pt; the toolbar is 44pt plus an 8pt gap.
        viewOffset: -96,
      });
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('60'),
        3000,
        ToastType.INFO,
      );
    });

    test('handles disableAutoScroll option', async () => {
      jest.mocked(useReadingProgress).mockReturnValue({
        updateProgress: mockUpdateProgress,
        scheduleProgressUpdate: mockUpdateProgress,
        initialLastSentenceRead: 5,
        hadExistingProgressOnMount: true,
      } as any);

      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
          disableAutoScroll: true,
        }),
      );

      // With disableAutoScroll=true, should not trigger auto-scroll
      await act(() => {
        result.current.handleFlashListLoad();
      });

      // Toast should not be shown for resume position
      expect(mockShowToast).not.toHaveBeenCalled();
    });

    test('handles article change and resets state', async () => {
      const { result, rerender } = await renderHook(
        ({ id }: { id: string }) =>
          useArticleScreen({
            id,
            showToast: mockShowToast,
          }),
        { initialProps: { id: '1' } },
      );

      // Mark FlashList as ready
      await act(() => {
        result.current.handleFlashListLoad();
      });

      // Change article ID
      await rerender({ id: '2' });

      // State should be reset for new article
      // (This tests the useEffect with articleId dependency)
      // Hook should not crash and should accept new article ID
      expect(result.current).toBeDefined();
    });
  });

  describe('Progress Updates', () => {
    test('forwards the latest visible sentence to the persistence hook', async () => {
      const { result } = await renderHook(() =>
        useArticleScreen({
          id: '1',
          showToast: mockShowToast,
        }),
      );

      await act(() => {
        result.current.handleFlashListLoad();
      });

      // Simulate viewable items change
      await act(() => {
        result.current.handleViewableItemsChanged({
          viewableItems: [{ index: 3, isViewable: true, item: {} as any }],
        } as any);
      });

      expect(mockUpdateProgress).toHaveBeenCalledWith(3);
    });
  });
});
