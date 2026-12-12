/**
 * Hook Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - hook tests use renderHook
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

/**
 * useReview Hook Tests
 *
 * Tests the critical practice session hook that manages:
 * - Session initialization with due words
 * - Grade handling (Forgot / Guessed / Knew it)
 * - Word state transitions and FSRS updates
 * - Audio playback (Arabic word audio, English feedback for unknown)
 * - Translation display for vague/unknown words
 * - Session completion when all words known
 * - Progress tracking throughout session
 * - Query cache invalidation
 *
 * This hook is CRITICAL - any bugs directly impact core learning experience.
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';

import { useReview } from '@/hooks/review/useReview';
import { getPromptSnapshot } from '@/utils/promptTelemetry';
import {
  createFSRSMock,
  createMockWord,
  createWrapper,
  fsrsState,
  setupUseReviewMocks,
  type UseReviewMockRefs,
} from './review/useReviewTestSetup';
import { rootId } from '@/__tests__/helpers/ids';

// Mock dependencies
jest.mock('@/hooks/auth', () => ({
  useAuth: jest.fn((..._args: unknown[]) => ({ user: { id: 'test-user-123' } })),
}));

// Mock is in @/hooks/vocabulary below

jest.mock('@/services/audioPlayer', () => ({
  simpleAudioService: {
    play: jest.fn(),
    stop: jest.fn(),
    preconfigureAudioSession: jest.fn(),
    subscribe: jest.fn((..._args: unknown[]) => jest.fn()),
    getStatus: jest.fn((..._args: unknown[]) => ({})),
  },
}));

jest.mock('@/hooks/review/useSessionMetrics', () => ({
  useSessionMetrics: jest.fn(),
}));

jest.mock('@/hooks/review/useAudioPreloader', () => ({
  useAudioPreloader: jest.fn(),
}));

jest.mock('@/hooks/vocabulary', () => ({
  useFSRS: jest.fn(),
  useWordSizing: jest.fn((..._args: unknown[]) => 80),
}));

jest.mock('@/hooks/utils/useTimerCleanup', () => ({
  useTimerCleanup: jest.fn(),
}));

jest.mock('@/hooks/animations/useOpacityAnimation', () => ({
  useOpacityAnimation: jest.fn(),
}));

// Mock audioCache service
// Note: getAudio returns synchronously to avoid async timing issues in tests.
// Since production code uses `await audioCache.getAudio(url)`, awaiting a non-Promise
// value simply returns it immediately.
jest.mock('@/services/audioCache', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewAudioCacheMock(),
);

// Mock storageUtils to avoid supabase storage chain issues
jest.mock('@/utils/storageUtils', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewStorageUtilsMock(),
);

// Mock checkAuthentication from supabase service
jest.mock('@/services/supabase', () =>
  require('@/__tests__/helpers/reviewMocks').createReviewSupabaseMock(),
);

// Get mocked hooks for direct manipulation in tests
const { useFSRS } = require('@/hooks/vocabulary');
const { useAudioPreloader } = require('@/hooks/review/useAudioPreloader');

describe('useReview Hook', () => {
  let mocks: UseReviewMockRefs;

  beforeEach(() => {
    jest.clearAllMocks();
    mocks = setupUseReviewMocks();
  });

  describe('Initialization', () => {
    // Regression: the review lane runs its player at a 100 ms status interval so
    // the microphone gate observes didJustFinish quickly. useReview held a
    // status subscription it never read a single field from, so that interval
    // re-rendered the hook — and the entire review screen under it — ten times a
    // second for the whole of every prompt and every revealed answer.
    test('does not subscribe to audio status', async () => {
      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { simpleAudioService } = require('@/services/audioPlayer');
      expect(simpleAudioService.subscribe).not.toHaveBeenCalled();
    });

    test('should initialize with default state', async () => {
      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.currentWord).toBeNull();
      expect(result.current.wordQueue).toEqual([]);
      expect(result.current.progress).toBe(0);
      expect(result.current.isComplete).toBeFalsy();
      expect(result.current.isLoading).toBeFalsy();
      expect(result.current.showTranslation).toBeFalsy();
    });

    test('should initialize with word queue', async () => {
      const word1 = createMockWord({ root_id: rootId(101) });
      const word2 = createMockWord({ root_id: rootId(102) });

      useFSRS.mockReturnValue(fsrsState(mocks, word1, { wordQueue: [word1, word2] }));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.currentWord).toEqual(word1);
      expect(result.current.wordQueue).toHaveLength(2);
      expect(result.current.currentSentence.wordForm).toBe('كتاب');
    });

    test('should preconfigure audio session on mount', async () => {
      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      expect(mocks.mockAudioPlayer.preconfigureAudioSession).toHaveBeenCalled();
    });
  });

  describe('Audio Playback', () => {
    // The preloader downloaded every word's audio for this session and knows
    // where each file went. Re-asking audioCache for that answer on every
    // prompt, reveal and replay cost three async hops each — plus two
    // filesystem stats per file once the cache's five-minute memory TTL
    // expired, which any real session outlives.
    test('plays a preloaded file without going back to the cache', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { audioCache } = require('@/services/audioCache');
      // jest.config sets resetMocks, which strips the implementations declared
      // in the jest.mock factories above before every test.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { generateStorageUrl } = require('@/utils/storageUtils');
      generateStorageUrl.mockImplementation(
        (bucket: string, path: string) => `https://example.com/storage/${bucket}/${path}`,
      );
      const word = createMockWord({
        root: {
          id: 101,
          letters: 'كتاب',
          meaning: 'book',
          audio_url: 'audio/kitab.mp3',
          audio_url_en: 'audio/book.mp3',
        },
      });
      const url = 'https://example.com/storage/audio/audio/kitab.mp3';

      useAudioPreloader.mockReturnValue({
        isPreloading: false,
        isReady: true,
        resolveCached: jest.fn((candidate: string) =>
          candidate === url ? '/cache/kitab.mp3' : undefined,
        ),
        forgetCached: jest.fn(),
      });
      useFSRS.mockReturnValue(fsrsState(mocks, word));
      mocks.mockAudioPlayer.play.mockResolvedValue(true);
      audioCache.getAudio.mockClear();

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(async () => {
        await result.current.handleReplayAudio();
      });
      expect(mocks.mockAudioPlayer.play).toHaveBeenCalledWith(
        expect.objectContaining({ audioUrl: '/cache/kitab.mp3' }),
        expect.anything(),
      );
      expect(audioCache.getAudio).not.toHaveBeenCalled();
    });

    // `resolveCached` answers `undefined` for a file the preloader never
    // reached. The prompt row compared it with `null`, so every row ever
    // written claimed a cache hit and a play-time miss was invisible.
    test.each([
      { lookup: '/cache/kitab.mp3', cacheMissed: false },
      { lookup: undefined, cacheMissed: true },
    ])(
      'records a play-time cache miss on the prompt ($lookup)',
      async ({ lookup, cacheMissed }) => {
        useAudioPreloader.mockReturnValue({
          isPreloading: false,
          isReady: true,
          resolveCached: jest.fn(() => lookup),
          forgetCached: jest.fn(),
        });
        useFSRS.mockReturnValue(fsrsState(mocks, createMockWord()));
        mocks.mockAudioPlayer.play.mockResolvedValue(true);

        const { result } = await renderHook(() => useReview(), { wrapper: createWrapper() });

        await waitFor(() => {
          expect(getPromptSnapshot(result.current.currentWordKey)?.started).toBe(true);
        });
        expect(getPromptSnapshot(result.current.currentWordKey)?.cacheMissed).toBe(cacheMissed);
      },
    );

    test('a late prompt handoff cannot replace the English answer', async () => {
      const handoff = Promise.withResolvers<void>();
      const setPlaybackPriority = jest
        .fn((_playbackOnly: boolean) => Promise.resolve())
        .mockReturnValueOnce(handoff.promise);
      useFSRS.mockReturnValue(fsrsState(mocks, createMockWord()));
      const { result } = await renderHook(() => useReview({ setPlaybackPriority }), {
        wrapper: createWrapper(),
      });
      expect(setPlaybackPriority).toHaveBeenCalledWith(true);

      await act(() => result.current.revealAnswer());
      await waitFor(() => {
        expect(mocks.mockAudioPlayer.play).toHaveBeenCalledWith(
          expect.objectContaining({ audioUrl: expect.stringContaining('/book.mp3') }),
          expect.anything(),
        );
      });
      await act(async () => {
        handoff.resolve();
        await handoff.promise;
      });

      expect(mocks.mockAudioPlayer.play).toHaveBeenCalledTimes(1);
      expect(setPlaybackPriority).not.toHaveBeenCalledWith(false);
      expect(result.current.promptAudioDoneKey).toBeNull();
    });

    test('closing during a prompt handoff invalidates playback before unmount', async () => {
      const handoff = Promise.withResolvers<void>();
      const setPlaybackPriority = jest.fn((_playbackOnly: boolean) => handoff.promise);
      useFSRS.mockReturnValue(fsrsState(mocks, createMockWord()));
      const { result } = await renderHook(
        () => useReview({ setPlaybackPriority, onClose: jest.fn() }),
        {
          wrapper: createWrapper(),
        },
      );
      expect(setPlaybackPriority).toHaveBeenCalledWith(true);

      await act(() => result.current.handleClose());
      await act(async () => {
        handoff.resolve();
        await handoff.promise;
      });
      expect(mocks.mockAudioPlayer.play).not.toHaveBeenCalled();
      expect(setPlaybackPriority).not.toHaveBeenCalledWith(false);
    });

    test('replay inherits the hands-free gate without reopening the mic under playback', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { simpleAudioService } = require('@/services/audioPlayer');
      const setPlaybackPriority = jest.fn((_playbackOnly: boolean) => Promise.resolve());
      useFSRS.mockReturnValue(fsrsState(mocks, createMockWord()));
      const { result } = await renderHook(() => useReview({ setPlaybackPriority }), {
        wrapper: createWrapper(),
      });
      await waitFor(() => expect(simpleAudioService.subscribe).toHaveBeenCalledTimes(1));

      await act(async () => {
        await result.current.handleReplayAudio();
      });
      await waitFor(() => expect(simpleAudioService.subscribe).toHaveBeenCalledTimes(2));
      expect(setPlaybackPriority).not.toHaveBeenCalledWith(false);
      expect(result.current.promptAudioDoneKey).toBeNull();

      simpleAudioService.getStatus.mockReturnValue({ didJustFinish: true });
      await act(() => jest.advanceTimersByTime(500));
      expect(setPlaybackPriority).toHaveBeenLastCalledWith(false);
      expect(result.current.promptAudioDoneKey).toBe(result.current.currentWordKey);
    });

    test('a slow cache lookup cannot replace a newer replay', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { audioCache } = require('@/services/audioCache');
      const word = createMockWord();
      let resolveOldLookup!: (path: string) => void;
      const oldLookup = new Promise<string>(resolve => {
        resolveOldLookup = resolve;
      });
      const resolveCached = jest
        .fn()
        .mockReturnValueOnce(null)
        .mockReturnValueOnce('/cache/newest.mp3');

      useAudioPreloader.mockReturnValue({
        isPreloading: true,
        isReady: false,
        resolveCached,
        forgetCached: jest.fn(),
      });
      useFSRS.mockReturnValue(fsrsState(mocks, word));
      audioCache.getAudio.mockReturnValueOnce(oldLookup);
      mocks.mockAudioPlayer.play.mockResolvedValue(true);

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      await act(() => {
        void result.current.handleReplayAudio();
      });
      // Reach the first cache lookup before superseding its handoff.
      await waitFor(() => expect(audioCache.getAudio).toHaveBeenCalledTimes(1));
      await act(() => {
        void result.current.handleReplayAudio();
      });
      await waitFor(() => {
        expect(mocks.mockAudioPlayer.play).toHaveBeenCalledWith(
          expect.objectContaining({ audioUrl: '/cache/newest.mp3' }),
          expect.anything(),
        );
      });

      resolveOldLookup('/cache/stale.mp3');
      await act(async () => {
        await oldLookup;
        await Promise.resolve();
      });

      expect(mocks.mockAudioPlayer.play).toHaveBeenCalledTimes(1);
    });

    it('should play Arabic audio when word loads', async () => {
      const word = createMockWord({
        root: {
          id: 101,
          letters: 'كتاب',
          meaning: 'book',
          audio_url: 'audio/kitab.mp3',
          audio_url_en: 'audio/book.mp3',
        },
      });

      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      await waitFor(() => {
        expect(mocks.mockAudioPlayer.play).toHaveBeenCalled();
      });
    });

    test('should not play audio during preloading', async () => {
      useAudioPreloader.mockReturnValue({
        isPreloading: true,
        isReady: false,
      });

      const word = createMockWord();
      useFSRS.mockReturnValue(fsrsState(mocks, word));

      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      expect(mocks.mockAudioPlayer.play).not.toHaveBeenCalled();
    });

    test('should stop audio on session completion', async () => {
      useFSRS.mockReturnValue(fsrsState(mocks, null, { isComplete: true, progress: 100 }));

      const wrapper = createWrapper();
      await renderHook(() => useReview(), { wrapper });

      expect(mocks.mockAudioPlayer.stop).toHaveBeenCalled();
    });
  });

  // Grading tests live in useReview.grade.test.tsx

  describe('Progress Tracking', () => {
    test('does not complete while an uninitialized queue has no current card', async () => {
      useFSRS.mockReturnValue(fsrsState(mocks, null, { isLoading: false, progress: 0 }));
      const { result, rerender } = await renderHook(() => useReview(), {
        wrapper: createWrapper(),
      });
      await act(() => jest.advanceTimersByTime(1000));
      expect(result.current.maxProgress).toBe(0);
      useFSRS.mockReturnValue(fsrsState(mocks, createMockWord(), { progress: 0 }));
      await rerender({});
      expect(result.current.maxProgress).toBe(0);
      expect(result.current.isComplete).toBe(false);
    });

    test('should update progress as words are reviewed', async () => {
      useFSRS.mockReturnValue(
        fsrsState(mocks, createMockWord(), {
          wordQueue: [createMockWord(), createMockWord()],
          progress: 50,
        }),
      );

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.progress).toBe(50);
    });

    test('should reach 100% progress on completion', async () => {
      useFSRS.mockReturnValue(fsrsState(mocks, null, { isComplete: true, progress: 100 }));

      const wrapper = createWrapper();
      const { result } = await renderHook(() => useReview(), { wrapper });

      expect(result.current.progress).toBe(100);
      expect(result.current.isComplete).toBeTruthy();
    });
  });

  // Session completion, edge cases, cleanup, metrics, and audio preloader tests
  // moved to useReview.session.test.tsx

  // Vague/hint state tests live in useReview.grade.test.tsx
});
