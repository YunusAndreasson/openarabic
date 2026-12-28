/**
 * Hook Tests - useAudioPreloader
 *
 * Modern Jest 29 Patterns:
 * - @jest/globals explicit imports
 * - jest.mocked() for type-safe mocking
 * - renderHook from @testing-library/react-native
 */

import { describe, expect, jest, beforeEach } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { clearAllPreloadedSources, clearPreloadedSource, preload } from 'expo-audio';

// expo-audio is mocked via moduleNameMapper → __mocks__/expo-audio.js

jest.mock('@/services/audioCache', () => ({
  audioCache: {
    getAudio: jest.fn(),
  },
}));

jest.mock('@/utils/storageUtils', () => ({
  generateStorageUrl: jest.fn(
    (bucket: string, path: string) => `https://storage.example.com/${bucket}/${path}`,
  ),
}));

import { useAudioPreloader } from '@/hooks/review/useAudioPreloader';
import { audioCache } from '@/services/audioCache';
import type { StudyWord } from '@/types/vocabulary.types';
import { generateStorageUrl } from '@/utils/storageUtils';
import { rootId, userId } from '@/__tests__/helpers/ids';
import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';

const mockAudioCache = jest.mocked(audioCache);
const mockPreload = jest.mocked(preload);
const mockClearPreloadedSource = jest.mocked(clearPreloadedSource);
const mockClearAllPreloadedSources = jest.mocked(clearAllPreloadedSources);
const mockGenerateStorageUrl = jest.mocked(generateStorageUrl);

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('useAudioPreloader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAudioCache.getAudio.mockResolvedValue('cached-path');
    mockPreload.mockResolvedValue(undefined);
    mockGenerateStorageUrl.mockImplementation(
      (bucket, path) => `https://storage.example.com/${bucket}/${path ?? ''}`,
    );
  });

  // The `roots` join is letters / meaning with NOT NULL audio columns, and the
  // FSRS fields are all `fsrs_`-prefixed — the previous literal matched neither.
  const createMockWord = (id: number, audioUrl = '', audioUrlEn = ''): StudyWord =>
    createTestWord({
      root_id: rootId(id),
      user_id: userId('user-123'),
      root: {
        id,
        letters: 'test',
        meaning: 'test',
        audio_url: audioUrl,
        audio_url_en: audioUrlEn,
      },
      fsrs_stability: 2.5,
      fsrs_difficulty: 0.3,
      fsrs_due: new Date().toISOString(),
      fsrs_last_review: new Date().toISOString(),
      fsrs_reps: 5,
      fsrs_lapses: 1,
      fsrs_state: 2,
      fsrs_scheduled_days: 7,
      created_at: new Date().toISOString(),
    });

  describe('Initial state', () => {
    test('should return initial state with empty word queue', async () => {
      const { result } = await renderHook(() => useAudioPreloader([], false));

      expect(result.current.isPreloading).toBeFalsy();
      expect(result.current.isReady).toBeFalsy();
    });

    test('should not crash with empty array', async () => {
      const { result } = await renderHook(() => useAudioPreloader([], false));
      expect(result.current).toBeDefined();
    });
  });

  describe('Return value structure', () => {
    test('should return all expected properties', async () => {
      const { result } = await renderHook(() => useAudioPreloader([], false));

      expect(result.current).toHaveProperty('isPreloading');
      expect(result.current).toHaveProperty('isReady');
      // No percentage: the loading screen that read it showed 0 → 50 → 100
      // over the first card's two files, which is not progress worth quoting.
      expect(result.current).not.toHaveProperty('progress');
    });

    test('should return boolean for isPreloading', async () => {
      const { result } = await renderHook(() => useAudioPreloader([], false));
      expect(typeof result.current.isPreloading).toBe('boolean');
    });
  });

  describe('Session complete behavior', () => {
    test('should not attempt preload when session is already complete', async () => {
      const words = [createMockWord(1, 'audio1.mp3')];

      await renderHook(() => useAudioPreloader(words, true));

      // Should not call getAudio when session is complete
      expect(mockAudioCache.getAudio).not.toHaveBeenCalled();
    });
  });

  describe('Cache and native preload behavior', () => {
    test('does not preload or expose a failed remote cache fallback', async () => {
      const word = createMockWord(1, 'audio1.mp3');
      const remoteUrl = 'https://storage.example.com/audio/audio1.mp3';
      mockAudioCache.getAudio.mockResolvedValue(remoteUrl);

      const { result } = await renderHook(() => useAudioPreloader([word], false));

      await waitFor(() => expect(result.current.isReady).toBe(true));

      expect(mockPreload).not.toHaveBeenCalled();
      expect(result.current.resolveCached(remoteUrl)).toBeUndefined();
    });

    test('treats an invalid undefined cache result as a miss', async () => {
      const word = createMockWord(1, 'audio1.mp3');
      const remoteUrl = 'https://storage.example.com/audio/audio1.mp3';
      mockAudioCache.getAudio.mockResolvedValueOnce(
        undefined as unknown as Awaited<ReturnType<typeof audioCache.getAudio>>,
      );

      const { result } = await renderHook(() => useAudioPreloader([word], false));

      await waitFor(() => expect(result.current.isReady).toBe(true));

      expect(mockPreload).not.toHaveBeenCalled();
      expect(result.current.resolveCached(remoteUrl)).toBeUndefined();
    });

    test('stores and preloads a valid local cache path', async () => {
      const word = createMockWord(1, 'audio1.mp3');
      const remoteUrl = 'https://storage.example.com/audio/audio1.mp3';
      mockAudioCache.getAudio.mockResolvedValue('/cache/audio1.mp3');

      const { result } = await renderHook(() => useAudioPreloader([word], false));

      await waitFor(() => expect(result.current.isReady).toBe(true));

      expect(mockPreload).toHaveBeenCalledWith('/cache/audio1.mp3');
      expect(result.current.resolveCached(remoteUrl)).toBe('/cache/audio1.mp3');

      await act(() => result.current.forgetCached(remoteUrl));
      expect(mockClearPreloadedSource).toHaveBeenCalledWith('/cache/audio1.mp3');
      expect(result.current.resolveCached(remoteUrl)).toBeUndefined();
    });
  });

  describe('Render isolation', () => {
    test('the Arabic prompt releases the first card while English is still downloading', async () => {
      const arabic = deferred<string>();
      const english = deferred<string>();
      mockAudioCache.getAudio.mockImplementation(url => {
        if (url.endsWith('audio1.mp3')) return arabic.promise;
        return english.promise;
      });

      const { result } = await renderHook(() =>
        useAudioPreloader([createMockWord(1, 'audio1.mp3', 'audio1-en.mp3')], false),
      );

      await waitFor(() => expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(2));
      expect(result.current.isPreloading).toBe(true);

      expect(mockAudioCache.getAudio).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('/audio1.mp3'),
        { quick: true },
      );
      await act(async () => arabic.resolve('/cache/audio1.mp3'));
      expect(result.current.isPreloading).toBe(false);
      expect(result.current.isReady).toBe(true);

      await act(async () => english.resolve('/cache/audio1-en.mp3'));
      await waitFor(() => expect(result.current.isReady).toBe(true));
      expect(result.current.isPreloading).toBe(false);
    });

    test('does not rerender when background files finish', async () => {
      const background = deferred<string>();
      mockAudioCache.getAudio.mockImplementation(url => {
        if (url.endsWith('audio2.mp3')) return background.promise;
        return Promise.resolve('/cache/audio1.mp3');
      });

      let renderCount = 0;
      const { result } = await renderHook(() => {
        renderCount++;
        return useAudioPreloader(
          [createMockWord(1, 'audio1.mp3'), createMockWord(2, 'audio2.mp3')],
          false,
        );
      });

      await waitFor(() => expect(result.current.isReady).toBe(true));
      await waitFor(() => expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(2));
      const rendersAfterSessionReady = renderCount;

      await act(async () => background.resolve('/cache/audio2.mp3'));
      await waitFor(() => expect(mockPreload).toHaveBeenCalledWith('/cache/audio2.mp3'));

      expect(renderCount).toBe(rendersAfterSessionReady);
    });

    test('does not rerender when a first-card file lands after the loading deadline', async () => {
      jest.useFakeTimers();
      const audio = deferred<string>();
      mockAudioCache.getAudio.mockReturnValue(audio.promise);

      let renderCount = 0;
      const { result } = await renderHook(() => {
        renderCount++;
        return useAudioPreloader([createMockWord(1, 'audio1.mp3')], false);
      });

      try {
        expect(result.current.isPreloading).toBe(true);
        await act(async () => jest.advanceTimersByTimeAsync(1200));
        const url = 'https://storage.example.com/audio/audio1.mp3';
        expect(result.current.resolveCached(url, true)).toBe(url);
        expect(result.current.resolveCached(url, true)).toBeUndefined();
        expect(result.current.isReady).toBe(true);
        const rendersAfterDeadline = renderCount;

        await act(async () => audio.resolve('/cache/audio1.mp3'));

        expect(renderCount).toBe(rendersAfterDeadline);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  test('keeps disk hits but rotates native buffers with the actual current card', async () => {
    const words = [1, 2, 3, 4].map(id => createMockWord(id, id + '.mp3', id + '-en.mp3'));
    mockAudioCache.getAudio.mockImplementation(async url => '/cache/' + url.split('/').pop());
    const { result, rerender } = await renderHook(
      (index: number) => useAudioPreloader(words, false, words[index]),
      { initialProps: 3 },
    );
    await waitFor(() => expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(8));
    await waitFor(() => expect(mockPreload).toHaveBeenCalledTimes(6));
    expect(mockPreload).toHaveBeenCalledWith('/cache/4.mp3');
    expect(mockPreload).not.toHaveBeenCalledWith('/cache/3.mp3');
    await rerender(0);
    await waitFor(() => expect(mockClearPreloadedSource).toHaveBeenCalledTimes(2));
    expect(mockClearPreloadedSource).toHaveBeenCalledWith('/cache/4-en.mp3');
    expect(mockPreload).toHaveBeenCalledWith('/cache/3.mp3');
    expect(result.current.resolveCached('https://storage.example.com/audio/4.mp3')).toBe(
      '/cache/4.mp3',
    );
    await rerender(3);
    await waitFor(() => expect(mockPreload).toHaveBeenCalledTimes(10));
    expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(8);
  });

  test('an English-only card never blocks on a stalled answer', async () => {
    const answer = deferred<string>();
    mockAudioCache.getAudio.mockReturnValue(answer.promise);
    const { result } = await renderHook(() =>
      useAudioPreloader([createMockWord(1, '', 'en.mp3')], false),
    );
    expect(result.current.isReady).toBe(true);
    await act(async () => answer.resolve('/cache/en.mp3'));
  });

  test('clears an in-flight native preload after exit without holding the card', async () => {
    const pending = deferred<void>();
    mockPreload.mockReturnValueOnce(pending.promise);
    const { result, unmount } = await renderHook(() =>
      useAudioPreloader([createMockWord(1, 'ar.mp3')], false),
    );
    await waitFor(() => expect(result.current.isReady).toBe(true));
    await unmount();
    expect(mockClearPreloadedSource).not.toHaveBeenCalled();
    await act(async () => pending.resolve());
    await waitFor(() => expect(mockClearPreloadedSource).toHaveBeenCalledWith('cached-path'));
  });

  describe('Cancellation', () => {
    test('does not enter native preload when a cache lookup finishes after unmount', async () => {
      const audio = deferred<string>();
      mockAudioCache.getAudio.mockReturnValue(audio.promise);

      const { unmount } = await renderHook(() =>
        useAudioPreloader([createMockWord(1, 'audio1.mp3')], false),
      );
      await waitFor(() => expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(1));

      await unmount();
      await act(async () => audio.resolve('/cache/audio1.mp3'));

      expect(mockPreload).not.toHaveBeenCalled();
    });

    test('releases only review-owned native buffers when unmounted', async () => {
      const { result, unmount } = await renderHook(() =>
        useAudioPreloader([createMockWord(1, 'audio1.mp3')], false),
      );
      await waitFor(() => expect(result.current.isReady).toBe(true));

      await unmount();

      expect(mockClearPreloadedSource).toHaveBeenCalledWith('cached-path');
      expect(mockClearAllPreloadedSources).not.toHaveBeenCalled();
    });

    test('does not start another background batch after unmount', async () => {
      jest.useFakeTimers();
      const background = Array.from({ length: 6 }, () => deferred<string>());
      let backgroundIndex = 0;
      mockAudioCache.getAudio.mockImplementation(url => {
        if (url.endsWith('audio1.mp3')) return Promise.resolve('/cache/audio1.mp3');
        return background[backgroundIndex++]!.promise;
      });

      const words = Array.from({ length: 7 }, (_, index) =>
        createMockWord(index + 1, `audio${index + 1}.mp3`),
      );
      const { result, unmount } = await renderHook(() => useAudioPreloader(words, false));

      try {
        await act(async () => Promise.resolve());
        expect(result.current.isReady).toBe(true);
        // First-card audio plus the first five-file background batch.
        expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(6);

        await unmount();
        await act(async () => {
          background
            .slice(0, 5)
            .forEach((item, index) => item.resolve(`/cache/audio${index + 2}.mp3`));
          await Promise.resolve();
          await jest.advanceTimersByTimeAsync(100);
        });

        expect(mockAudioCache.getAudio).toHaveBeenCalledTimes(6);
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
