/**
 * useWordAudioPlayback Hook Tests
 *
 * Tests word audio playback with haptics and error handling.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { describe, expect, test, jest, beforeEach } from '@jest/globals';

import { STRINGS } from '@/constants/strings';
import { useWordAudioPlayback } from '@/hooks/audio/useWordAudioPlayback';
import type { WordAudioData } from '@/utils/audioUtils';

// Mock dependencies. The hook only issues commands, so it calls the service
// directly rather than subscribing to its status.
const mockPlay = jest.fn(async (..._args: unknown[]) => true);
const mockPlayOverArticle = jest.fn(async (..._args: unknown[]) => undefined);
const mockStatus: { currentTrack: { articleId?: number } | null; playbackState: string } = {
  currentTrack: null,
  playbackState: 'idle',
};
jest.mock('@/services/audioPlayer', () => ({
  simpleAudioService: {
    play: (...args: unknown[]) => mockPlay(...args),
    playOverArticle: (...args: unknown[]) => mockPlayOverArticle(...args),
    getStatus: () => mockStatus,
  },
}));

const mockHandleError = jest.fn();
jest.mock('@/utils/errorHandling', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

const mockGenerateWordAudioTrack = jest.fn<(...args: unknown[]) => Promise<unknown>>();
jest.mock('@/utils/audioUtils', () => ({
  generateWordAudioTrack: (...args: unknown[]) => mockGenerateWordAudioTrack(...args),
}));

describe('useWordAudioPlayback', () => {
  const mockWord: WordAudioData = {
    id: 42,
    letters: 'كتب',
    meaning: 'to write',
    audio_url: 'https://example.com/audio.mp3',
    audio_url_en: 'https://example.com/audio_en.mp3',
  };

  const mockTrack = {
    audioUrl: 'https://example.com/audio.mp3',
    title: 'كتب',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGenerateWordAudioTrack.mockResolvedValue(mockTrack);
    mockPlay.mockResolvedValue(true);
    mockStatus.currentTrack = null;
  });

  describe('Basic Functionality', () => {
    test('returns a playback function', async () => {
      const { result } = await renderHook(() => useWordAudioPlayback());
      expect(typeof result.current).toBe('function');
    });

    test('generates audio track and plays it', async () => {
      const { result } = await renderHook(() => useWordAudioPlayback());

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockGenerateWordAudioTrack).toHaveBeenCalledWith(mockWord);
      expect(mockPlay).toHaveBeenCalledWith(mockTrack);
    });

    test('plays over an article being listened to instead of replacing it', async () => {
      mockStatus.currentTrack = { articleId: 1 };
      const { result } = await renderHook(() => useWordAudioPlayback());

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockPlayOverArticle).toHaveBeenCalledWith(mockTrack.audioUrl);
      expect(mockPlay).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    test('handles playback errors gracefully', async () => {
      const error = new Error('Playback failed');
      mockPlay.mockRejectedValueOnce(error);

      const { result } = await renderHook(() => useWordAudioPlayback());

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          showToast: false,
        }),
      );
    });

    test('shows toast on error when configured', async () => {
      const error = new Error('Playback failed');
      mockPlay.mockRejectedValueOnce(error);

      const { result } = await renderHook(() => useWordAudioPlayback({ showErrorToast: true }));

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          showToast: true,
        }),
      );
    });

    test('uses default error message', async () => {
      const error = new Error('Playback failed');
      mockPlay.mockRejectedValueOnce(error);

      const { result } = await renderHook(() => useWordAudioPlayback());

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          toastMessage: STRINGS.WORD_AUDIO_PLAY_FAILED,
        }),
      );
    });
  });

  describe('Unmount', () => {
    test('does not play a word whose screen went away while its audio resolved', async () => {
      const { result, unmount } = await renderHook(() => useWordAudioPlayback());
      const playWordAudio = result.current;
      await unmount();

      await act(async () => {
        await playWordAudio(mockWord);
      });

      expect(mockPlay).not.toHaveBeenCalled();
    });
  });

  describe('No Audio Track', () => {
    test('does not play when no track is generated', async () => {
      mockGenerateWordAudioTrack.mockResolvedValueOnce(null);

      const { result } = await renderHook(() => useWordAudioPlayback());

      await act(async () => {
        await result.current(mockWord);
      });

      expect(mockPlay).not.toHaveBeenCalled();
    });
  });

  describe('Options', () => {
    test('accepts showErrorToast option', async () => {
      const { result } = await renderHook(() =>
        useWordAudioPlayback({
          showErrorToast: true,
        }),
      );

      expect(typeof result.current).toBe('function');
    });

    test('uses default options when none provided', async () => {
      const { result } = await renderHook(() => useWordAudioPlayback());

      // Default behavior - function should work
      expect(typeof result.current).toBe('function');
    });
  });
});
