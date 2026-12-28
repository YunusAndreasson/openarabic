/**
 * Audio Player Service Tests
 *
 * Tests the SimpleAudioService class which manages all audio playback in the app.
 * Covers:
 * - Single track playback (play, stop, seekTo)
 * - Playlist mode with automatic track advancement
 * - Audio session configuration and error recovery
 * - Event subscriptions and status updates
 * - Sleep timer integration
 * - Background audio handling
 * - Memory cleanup
 *
 * Modern Jest 29 Patterns:
 * - ✅ jest.mocked() for type-safe mocking
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - tests share service instance and need isolation
 */

import { describe, test, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { Platform } from 'react-native';

import type { EnhancedAudioTrack } from '@/types/audio.types';

// Mock dependencies BEFORE importing service
// resetMocks: true (jest.config.js) wipes implementations set at module-factory
// time, so a jest.fn(async (..._args: unknown[]) => ...) member returns undefined during
// tests. That is fine for awaited members (await undefined resolves) but any
// member the service uses via promise chaining (`.catch()`) would throw a
// synchronous TypeError mid-test. Fire-and-forget members with no assertion
// handle are therefore plain functions; members asserted on in tests stay
// jest.fn (call tracking survives resets, and their resolved values are only
// ever awaited).
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: jest.fn(async (..._args: unknown[]) => undefined),
  setIsAudioActiveAsync: jest.fn(async (..._args: unknown[]) => undefined),
  preload: () => Promise.resolve(undefined),
  clearPreloadedSource: () => Promise.resolve(undefined),
  clearAllPreloadedSources: () => Promise.resolve(undefined),
}));

// Not `{ virtual: true }`: alongside jest.setup.js's own react-native mock, the
// virtual one was not reliably the module the service received — in a full
// parallel run the service could end up with the setup mock, and a test that
// switches Platform.OS then changed an object the service never read.
jest.mock('react-native', () => {
  return {
    Platform: { OS: 'ios' },
    AppState: {
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
  };
});

jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
  // Mirrors the real toError: audioPlayer routes caught unknowns through it so
  // thrown non-Errors can't render as "[object Object]" in the message.
  toError: (error: unknown) => (error instanceof Error ? error : new Error(String(error))),
}));

jest.mock('@/utils/transitionSound', () => ({
  playTransitionSound: jest.fn(async (..._args: unknown[]) => undefined),
}));

// Import mocked modules
import NetInfo from '@react-native-community/netinfo';
import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
import { AppState } from 'react-native';
import { isArticleAudioPaused } from '@/hooks/audio/articleAudioStatus';
import { audioCache } from '@/services/audioCache';
import { handleError } from '@/utils/errorHandling';
import { playTransitionSound } from '@/utils/transitionSound';

// Type-safe mocks
const mockCreateAudioPlayer = jest.mocked(createAudioPlayer);
const mockSetAudioModeAsync = jest.mocked(setAudioModeAsync);
const mockSetIsAudioActiveAsync = jest.mocked(setIsAudioActiveAsync);
const mockHandleError = jest.mocked(handleError);
const mockPlayTransitionSound = jest.mocked(playTransitionSound);

// Import service AFTER mocks
import type { AudioStatus } from '@/services/audioPlayer';
import { articleId } from '@/__tests__/helpers/ids';
import { createNetInfoStateMock } from '@/__tests__/helpers/serviceMocks';
import { STRINGS } from '@/constants/strings';
import type { AudioPlayer } from 'expo-audio';

describe('audioPlayer service', () => {
  // The class itself is not exported — only the singleton — so the constructor is
  // reached through it. `.constructor` is typed `Function`, which is not
  // constructable and left `audioService` (and every status callback below)
  // implicitly `any`.
  type SimpleAudioServiceCtor =
    new () => typeof import('@/services/audioPlayer').simpleAudioService;

  let SimpleAudioService: SimpleAudioServiceCtor;
  let audioService: InstanceType<SimpleAudioServiceCtor>;

  // Mock audio player instance. The signatures are spelled out because a bare
  // `jest.Mock` is `Mock<UnknownFunction>`: the `addListener` callback then
  // arrives as `unknown`, so every status this suite feeds through it was
  // unchecked.
  // The native listener receives partial status updates, so any subset of the
  // service's own AudioStatus is valid.
  type PlayerStatus = Partial<AudioStatus>;
  type StatusListener = (status: PlayerStatus) => void;

  let mockPlayer: {
    setPlaybackRate: jest.Mock<(rate: number) => void>;
    play: jest.Mock<() => void>;
    pause: jest.Mock<() => void>;
    remove: jest.Mock<() => void>;
    release: jest.Mock<() => void>;
    replace: jest.Mock<(source: unknown) => void>;
    seekTo: jest.Mock<(seconds: number) => Promise<void>>;
    addListener: jest.Mock<(event: string, callback: StatusListener) => { remove: () => void }>;
    setActiveForLockScreen: jest.Mock<(active: boolean) => void>;
    clearLockScreenControls: jest.Mock<() => void>;
  };

  // Test tracks
  const testTrack: EnhancedAudioTrack = {
    id: 'article-1',
    articleId: articleId(1),
    audioUrl: 'https://example.com/audio1.mp3',
    title: 'Test Article 1',
    imageUrl: 'https://example.com/image1.jpg',
  };

  const testTrack2: EnhancedAudioTrack = {
    id: 'article-2',
    articleId: articleId(2),
    audioUrl: 'https://example.com/audio2.mp3',
    title: 'Test Article 2',
  };

  const testTrack3: EnhancedAudioTrack = {
    id: 'article-3',
    articleId: articleId(3),
    audioUrl: 'https://example.com/audio3.mp3',
    title: 'Test Article 3',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'ios';

    // Create fresh mock player for each test
    // CRITICAL: Default mock must fire ready status to prevent waitForPlayerReady from hanging
    let statusCallback: StatusListener | null = null;
    mockPlayer = {
      play: jest.fn(),
      setPlaybackRate: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      release: jest.fn(),
      replace: jest.fn(),
      seekTo: jest.fn(async (..._args: unknown[]) => undefined),
      setActiveForLockScreen: jest.fn(),
      clearLockScreenControls: jest.fn(),
      addListener: jest.fn((event: string, callback: StatusListener) => {
        if (event === 'playbackStatusUpdate') {
          statusCallback = callback;
          // Automatically fire ready status to prevent tests from hanging
          // Tests that need specific behavior can override this
          process.nextTick(() => {
            if (statusCallback) {
              statusCallback({ isLoaded: true, playbackState: 'ready' });
            }
          });
        }
        return { remove: jest.fn() };
      }),
    };

    mockCreateAudioPlayer.mockReturnValue(mockPlayer as unknown as AudioPlayer);

    // Create fresh service instance for each test
    // Import service module to get class
    const audioPlayerModule = require('@/services/audioPlayer');
    SimpleAudioService = audioPlayerModule.simpleAudioService.constructor as SimpleAudioServiceCtor;
    audioService = new SimpleAudioService();
  });

  afterEach(async () => {
    // Cleanup service
    try {
      await audioService.destroy();
    } catch {
      // Ignore cleanup errors
    }
  });

  describe('Initialization', () => {
    test('should initialize with idle state', () => {
      const status = audioService.getStatus();

      expect(status.playing).toBeFalsy();
      expect(status.isLoaded).toBeFalsy();
      expect(status.isBuffering).toBeFalsy();
      expect(status.currentTime).toBe(0);
      expect(status.duration).toBe(0);
      expect(status.currentTrack).toBeNull();
      expect(status.playbackState).toBe('idle');
    });

    test('should initialize playlist mode as false', () => {
      const playlistInfo = audioService.getPlaylistInfo();

      expect(playlistInfo.isPlaylistMode).toBeFalsy();
      expect(playlistInfo.currentIndex).toBe(0);
      expect(playlistInfo.totalTracks).toBe(0);
    });

    test('should initialize with no listeners', () => {
      const status = audioService.getStatus();
      expect(status).toBeDefined();
      // If there were listeners, status updates would trigger them
    });
  });

  describe('Single Track Playback', () => {
    test('applies listening speed to the current and next article while word clips use their native default', async () => {
      audioService.setArticlePlaybackRate(0.75);
      expect(await audioService.play(testTrack)).toBe(true);
      expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(0.75);

      audioService.setArticlePlaybackRate(1.25);
      expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(1.25);
      mockPlayer.setPlaybackRate.mockClear();

      expect(
        await audioService.play({ id: 'word-1', audioUrl: testTrack.audioUrl, title: 'Word' }),
      ).toBe(true);
      audioService.setArticlePlaybackRate(1.5);
      expect(mockPlayer.setPlaybackRate).not.toHaveBeenCalled();

      expect(await audioService.play(testTrack2)).toBe(true);
      expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(1.5);
    });

    test('a rejected rate change leaves the article playable and keeps the preference for the next track', async () => {
      audioService.setArticlePlaybackRate(0.75);
      mockPlayer.setPlaybackRate.mockImplementationOnce(() => {
        throw new Error('player unavailable');
      });
      expect(await audioService.play(testTrack)).toBe(true);
      expect(await audioService.play(testTrack2)).toBe(true);
      expect(mockPlayer.setPlaybackRate.mock.calls).toEqual([[0.75], [0.75]]);
    });

    test('should play audio track successfully', async () => {
      const success = await audioService.play(testTrack);

      expect(success).toBeTruthy();
      expect(mockCreateAudioPlayer).toHaveBeenCalledWith(
        testTrack.audioUrl,
        expect.objectContaining({ updateInterval: 500 }),
      );
      expect(mockPlayer.play).toHaveBeenCalled();

      const status = audioService.getStatus();
      expect(status.playing).toBeTruthy();
      expect(status.currentTrack).toEqual(testTrack);
    });

    test('should configure audio session on first play', async () => {
      await audioService.play(testTrack);

      expect(mockSetIsAudioActiveAsync).toHaveBeenCalledWith(true);
      expect(mockSetAudioModeAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          shouldPlayInBackground: true,
          playsInSilentMode: true,
        }),
      );
    });

    test('should set loading state when playing new track', async () => {
      let loadingStateSeen = false;
      audioService.subscribe(status => {
        // The "loading state" the service emits explicitly sets isBuffering: true.
        // Plain "not yet loaded" (initial isLoaded: false) is not what we check for.
        if (status.isBuffering) {
          loadingStateSeen = true;
        }
      });

      await audioService.play(testTrack);

      expect(loadingStateSeen).toBeTruthy();
    });

    test('should skip loading state when skipLoadingState option is true', async () => {
      let loadingStateSeen = false;
      audioService.subscribe(status => {
        // The "loading state" the service emits explicitly sets isBuffering: true.
        // Plain "not yet loaded" (initial isLoaded: false) is not what we check for.
        if (status.isBuffering) {
          loadingStateSeen = true;
        }
      });

      await audioService.play(testTrack, { skipLoadingState: true });

      expect(loadingStateSeen).toBeFalsy();
    });

    test('should dispose old player and create a fresh one when switching tracks', async () => {
      await audioService.play(testTrack);

      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);

      await audioService.play(testTrack2);

      // Fresh player per track — the previous one is paused + removed, and a
      // new one is created. This eliminates the post-replace() isLoaded race
      // where subsequent tracks silently no-op.
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      expect(mockCreateAudioPlayer).toHaveBeenLastCalledWith(
        testTrack2.audioUrl,
        expect.objectContaining({ updateInterval: 500 }),
      );
      expect(mockPlayer.pause).toHaveBeenCalled();
      expect(mockPlayer.remove).toHaveBeenCalled();
      expect(mockPlayer.replace).not.toHaveBeenCalled();
    });

    test('should handle play errors gracefully', async () => {
      // Make both attempts fail (initial + retry)
      mockCreateAudioPlayer
        .mockImplementationOnce(() => {
          throw new Error('Audio creation failed');
        })
        .mockImplementationOnce(() => {
          throw new Error('Audio creation failed again');
        });

      const success = await audioService.play(testTrack);

      expect(success).toBeFalsy();
      expect(mockHandleError).toHaveBeenCalled();

      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
    });

    test('a play that fails for good leaves no track behind', async () => {
      // Every player this play builds refuses to start, the session-reset
      // retry's included.
      mockCreateAudioPlayer.mockReturnValue({
        ...mockPlayer,
        play: jest.fn((..._args: unknown[]) => {
          throw new Error('Player not ready');
        }),
      } as unknown as AudioPlayer);

      const success = await audioService.play(testTrack);

      // The streamed track's loading state was published first. Leaving its
      // track in the status read as "still loading" forever (isAudioBusy),
      // which silently swallowed every later Listen / Play All tap.
      expect(success).toBeFalsy();
      expect(audioService.getStatus().currentTrack).toBeNull();
    });

    test('should recover from a synchronous play() throw via session reset with a fresh player', async () => {
      // Player whose play() always throws synchronously (e.g. session conflict)
      const mockThrowingPlayer = {
        ...mockPlayer,
        play: jest.fn((..._args: unknown[]) => {
          throw new Error('Player not ready');
        }),
      };
      mockCreateAudioPlayer.mockReturnValueOnce(mockThrowingPlayer as unknown as AudioPlayer);

      const success = await audioService.play(testTrack);

      // The failed player is never blindly re-invoked (that retry could not
      // succeed — the source was already loaded — and could double-invoke a
      // removed player). Recovery is the outer catch: session reset plus one
      // retry with a FRESH player.
      expect(success).toBeTruthy();
      expect(mockThrowingPlayer.play).toHaveBeenCalledTimes(1);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    });

    test('should resolve immediately if player is ready with playbackState', async () => {
      let statusCallback: StatusListener | null = null;
      const mockPlayerWithListener = {
        ...mockPlayer,
        addListener: jest.fn((event: string, callback: StatusListener) => {
          if (event === 'playbackStatusUpdate') {
            statusCallback = callback;
            // Immediately fire ready state
            process.nextTick(() => {
              if (statusCallback) {
                statusCallback({ playbackState: 'ready' });
              }
            });
          }
          return { remove: jest.fn() };
        }),
      };
      mockCreateAudioPlayer.mockReturnValueOnce(mockPlayerWithListener as unknown as AudioPlayer);

      const success = await audioService.play(testTrack);

      expect(success).toBeTruthy();
      expect(mockPlayerWithListener.play).toHaveBeenCalled();
    });

    test('should resolve immediately if player is ready with isLoaded', async () => {
      let statusCallback: StatusListener | null = null;
      const mockPlayerWithListener = {
        ...mockPlayer,
        addListener: jest.fn((event: string, callback: StatusListener) => {
          if (event === 'playbackStatusUpdate') {
            statusCallback = callback;
            // Immediately fire ready state
            process.nextTick(() => {
              if (statusCallback) {
                statusCallback({ isLoaded: true });
              }
            });
          }
          return { remove: jest.fn() };
        }),
      };
      mockCreateAudioPlayer.mockReturnValueOnce(mockPlayerWithListener as unknown as AudioPlayer);

      const success = await audioService.play(testTrack);

      expect(success).toBeTruthy();
      expect(mockPlayerWithListener.play).toHaveBeenCalled();
    });

    test('should attempt audio session reset on first play failure', async () => {
      // A corrupted audio session surfaces when the loaded player is told to
      // play. It deliberately does NOT surface in the constructor — that is a
      // terminal device failure with its own (retry-free) path, below.
      const failingPlayer = {
        ...mockPlayer,
        play: jest.fn(() => {
          throw new Error('Audio session is corrupted');
        }),
      };
      mockCreateAudioPlayer.mockReturnValueOnce(failingPlayer as unknown as AudioPlayer);

      // Second attempt (after reset) succeeds
      mockCreateAudioPlayer.mockReturnValueOnce(mockPlayer as unknown as AudioPlayer);

      const success = await audioService.play(testTrack);

      // Should have tried twice (initial + retry after reset)
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      expect(success).toBeTruthy();
    });

    test('bounds repeated creation failures across tracks and reports a cause once', async () => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(100_000);
      mockCreateAudioPlayer.mockImplementation(() => {
        throw new Error('ISession.getController() on a null object reference');
      });

      for (let i = 0; i < 63; i++) await audioService.play(testTrack);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
      now.mockReturnValue(101_000);
      await audioService.playPlaylist([testTrack2]);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      now.mockReturnValue(102_000);
      await audioService.play(testTrack);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      now.mockReturnValue(110_000);
      await audioService.play(testTrack);
      now.mockReturnValue(169_000);
      await audioService.play(testTrack);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(3);
      // One a minute from here on, never none: whatever ran out can come back.
      now.mockReturnValue(170_000);
      await audioService.play(testTrack);
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(4);
      expect(mockHandleError).toHaveBeenCalledTimes(1);
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          showToast: true,
          toastMessage: STRINGS.AUDIO_PLAYER_UNAVAILABLE,
        }),
      );
    });

    test('a recovered constructor resets the delay but retains the session reporting history', async () => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(100_000);
      const fail = () => {
        throw new Error('MediaSession refused');
      };
      mockCreateAudioPlayer.mockImplementationOnce(fail);
      expect(await audioService.play(testTrack)).toBe(false);
      now.mockReturnValue(102_000);
      expect(await audioService.play(testTrack2)).toBe(true);
      mockCreateAudioPlayer.mockImplementationOnce(fail);
      expect(await audioService.play(testTrack)).toBe(false);
      expect(mockHandleError).toHaveBeenLastCalledWith(
        expect.any(Error),
        expect.objectContaining({
          captureSentry: false,
          showToast: true,
        }),
      );
      now.mockReturnValue(104_000);
      mockCreateAudioPlayer.mockImplementationOnce(() => {
        throw new Error('Different failure');
      });
      expect(await audioService.play(testTrack)).toBe(false);
      expect(mockHandleError).toHaveBeenLastCalledWith(
        expect.any(Error),
        expect.objectContaining({
          captureSentry: true,
          showToast: false,
        }),
      );
    });

    test('does not retry when the native player cannot be constructed', async () => {
      // Android rejects the AudioPlayer constructor when the platform
      // MediaSession comes back null; it then rejects for every subsequent
      // track too, so resetting the session and retrying only fails again.
      mockCreateAudioPlayer.mockImplementation(() => {
        throw new Error("Call to function 'AudioPlayer.constructor' has been rejected.");
      });

      const success = await audioService.play(testTrack);

      expect(success).toBeFalsy();
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
    });
  });

  describe('Stop Functionality', () => {
    test('should stop playback and dispose player', async () => {
      await audioService.play(testTrack);
      await audioService.stop();

      expect(mockPlayer.pause).toHaveBeenCalled();
      expect(mockPlayer.remove).toHaveBeenCalled();

      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
      expect(status.currentTrack).toBeNull();
      expect(status.currentTime).toBe(0);
      expect(status.duration).toBe(0);
    });

    test('should reset playlist state when stopping', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);
      await audioService.stop();

      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.isPlaylistMode).toBeFalsy();
      expect(playlistInfo.totalTracks).toBe(0);
    });

    test('should handle stop errors and still reset state', async () => {
      await audioService.play(testTrack);
      mockPlayer.pause.mockImplementationOnce(() => {
        throw new Error('Pause failed');
      });

      // stopInternal() catches pause errors silently, so stop() succeeds
      await audioService.stop();

      // State should be reset even if pause failed
      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
      expect(status.currentTrack).toBeNull();
    });
  });

  describe('Seek Functionality', () => {
    test('should seek to position', async () => {
      await audioService.play(testTrack);
      await audioService.seekTo(30);

      expect(mockPlayer.seekTo).toHaveBeenCalledWith(30);

      const status = audioService.getStatus();
      expect(status.currentTime).toBe(30);
    });

    test('should handle seek errors', async () => {
      await audioService.play(testTrack);
      mockPlayer.seekTo.mockRejectedValueOnce(new Error('Seek failed'));

      await expect(audioService.seekTo(30)).rejects.toThrow('Failed to seek audio playback');
    });

    test('should not seek if no player exists', async () => {
      await audioService.seekTo(30);

      expect(mockPlayer.seekTo).not.toHaveBeenCalled();
    });
  });

  describe('Pause and resume', () => {
    test('pause holds an article track in place without disposing it', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);
      mockPlayer.pause.mockClear();

      audioService.pause();

      expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
      expect(mockPlayer.remove).not.toHaveBeenCalled();
      expect(mockPlayer.clearLockScreenControls).not.toHaveBeenCalled();
      expect(audioService.getStatus().currentTrack?.id).toBe(testTrack.id);
      expect(audioService.getPlaylistInfo().isPlaylistMode).toBe(true);
    });

    test('pause and resume never touch a track without an article', async () => {
      const reviewClip: EnhancedAudioTrack = {
        id: 'review-1',
        audioUrl: 'file:///review.mp3',
        title: 'Review clip',
      };
      await audioService.play(reviewClip);
      mockPlayer.pause.mockClear();
      mockPlayer.play.mockClear();

      audioService.pause();
      const resumed = await audioService.resume();

      expect(mockPlayer.pause).not.toHaveBeenCalled();
      expect(mockPlayer.play).not.toHaveBeenCalled();
      expect(resumed).toBe(false);
    });

    test('resume re-activates the audio session before playing again', async () => {
      await audioService.playPlaylist([testTrack]);
      audioService.pause();
      mockSetIsAudioActiveAsync.mockClear();
      mockPlayer.play.mockClear();

      const resumed = await audioService.resume();

      expect(resumed).toBe(true);
      expect(mockSetIsAudioActiveAsync).toHaveBeenCalledWith(true);
      expect(mockPlayer.play).toHaveBeenCalledTimes(1);
      const activationOrder = mockSetIsAudioActiveAsync.mock.invocationCallOrder[0] ?? Infinity;
      const playOrder = mockPlayer.play.mock.invocationCallOrder[0] ?? -Infinity;
      expect(activationOrder).toBeLessThan(playOrder);
    });

    test('resume does nothing once the track has been stopped', async () => {
      await audioService.playPlaylist([testTrack]);
      await audioService.stop();
      mockPlayer.play.mockClear();

      expect(await audioService.resume()).toBe(false);
      expect(mockPlayer.play).not.toHaveBeenCalled();
    });
  });

  describe('Playlist Mode', () => {
    test('should start playlist with first track', async () => {
      const success = await audioService.playPlaylist([testTrack, testTrack2, testTrack3]);

      expect(success).toBeTruthy();

      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.isPlaylistMode).toBeTruthy();
      expect(playlistInfo.currentIndex).toBe(0);
      expect(playlistInfo.totalTracks).toBe(3);

      const status = audioService.getStatus();
      expect(status.currentTrack).toEqual(testTrack);
    });

    test('should skip loading state for a cached playlist start', async () => {
      let loadingStateSeen = false;
      audioService.subscribe(status => {
        // The "loading state" the service emits explicitly sets isBuffering: true.
        // Plain "not yet loaded" (initial isLoaded: false) is not what we check for.
        if (status.isBuffering) {
          loadingStateSeen = true;
        }
      });

      // A local file loads instantly — the intermediate state would only flash.
      const cachedTrack = { ...testTrack, audioUrl: 'file:///cache/audio1.mp3' };
      await audioService.playPlaylist([cachedTrack, testTrack2]);

      expect(loadingStateSeen).toBeFalsy();
    });

    test('should publish loading state for a streamed playlist start', async () => {
      let loadingStateSeen = false;
      let trackSeenWhileLoading: string | null = null;
      audioService.subscribe(status => {
        if (status.isBuffering) {
          loadingStateSeen = true;
          trackSeenWhileLoading = status.currentTrack?.id ?? null;
        }
      });

      // A remote source has to buffer. Suppressing the loading state here left
      // the MiniPlayer hidden and the Listen button inert for the whole buffer.
      await audioService.playPlaylist([testTrack, testTrack2]);

      expect(loadingStateSeen).toBeTruthy();
      // The track is published too, so the MiniPlayer can render immediately
      // with its title and artwork instead of waiting for playback.
      expect(trackSeenWhileLoading).toBe(testTrack.id);
    });

    describe('the other audio language, chosen while an article plays', () => {
      const inArabic = [testTrack, testTrack2].map(track => ({
        ...track,
        audioUrl: track.audioUrl.replace('.mp3', '-ar.mp3'),
        sourceUrl: track.audioUrl.replace('.mp3', '-ar.mp3'),
      }));

      test('carries on from the same share of the article', async () => {
        await audioService.playPlaylist([testTrack, testTrack2]);
        mockPlayer.addListener.mock.calls[0]?.[1]({ currentTime: 30, duration: 120 });
        Object.assign(mockPlayer, { duration: 80 });
        mockPlayer.play.mockClear();

        await audioService.replaceQueueSources(inArabic);

        expect(String(mockCreateAudioPlayer.mock.lastCall?.[0])).toContain('audio1-ar.mp3');
        expect(mockPlayer.seekTo).toHaveBeenLastCalledWith(20);
        expect(mockPlayer.play).toHaveBeenCalledTimes(1);
        expect(audioService.getQueue()).toEqual(inArabic);
      });

      test('leaves a paused article paused', async () => {
        await audioService.playPlaylist([testTrack, testTrack2]);
        await audioService.pause();
        mockPlayer.play.mockClear();

        await audioService.replaceQueueSources(inArabic);

        expect(mockPlayer.play).not.toHaveBeenCalled();
        expect(audioService.getStatus()).toMatchObject({ playing: false, isLoaded: true });
      });

      test('does nothing once another queue has taken over', async () => {
        await audioService.playPlaylist([testTrack3]);
        mockCreateAudioPlayer.mockClear();

        await audioService.replaceQueueSources(inArabic);

        expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
        expect(audioService.getQueue()).toEqual([testTrack3]);
      });
    });

    test('should return false for empty playlist', async () => {
      const success = await audioService.playPlaylist([]);

      expect(success).toBeFalsy();

      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.isPlaylistMode).toBeFalsy();
    });

    test('should call onTrackComplete callback when advancing tracks', async () => {
      const onTrackComplete = jest.fn();

      await audioService.playPlaylist([testTrack, testTrack2], onTrackComplete);

      // Simulate track completion by triggering didJustFinish event
      const addListenerCall = mockPlayer.addListener.mock.calls[0];
      expect(addListenerCall[0]).toBe('playbackStatusUpdate');

      const eventHandler = addListenerCall[1];

      // Trigger track finish
      eventHandler({ didJustFinish: true });

      // Wait for async advancement
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(onTrackComplete).toHaveBeenCalledWith(testTrack2);
    });

    test('should play transition sound between tracks', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);

      // Trigger track completion
      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 100));

      expect(mockPlayTransitionSound).toHaveBeenCalled();
    });

    test('should not play transition sound for single-track playlist', async () => {
      await audioService.playPlaylist([testTrack]);

      // Trigger track completion
      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 100));

      // Should stop instead of advancing (and not play transition)
      expect(mockPlayTransitionSound).not.toHaveBeenCalled();
    });

    test('should stop playlist when all tracks complete', async () => {
      await audioService.playPlaylist([testTrack]);

      // Trigger track completion
      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 100));

      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.isPlaylistMode).toBeFalsy();

      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
    });

    test('should prevent duplicate track advancement from race conditions', async () => {
      await audioService.playPlaylist([testTrack, testTrack2, testTrack3]);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];

      // Trigger multiple didJustFinish events rapidly
      eventHandler({ didJustFinish: true });
      eventHandler({ didJustFinish: true });
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 200));

      // Should have advanced once, not three times
      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.currentIndex).toBeLessThanOrEqual(1);
    });
  });

  describe('Sleep Timer Integration', () => {
    test('should track sleep timer expired state', () => {
      expect(audioService.isSleepTimerExpired()).toBeFalsy();

      audioService.markSleepTimerExpired();
      expect(audioService.isSleepTimerExpired()).toBeTruthy();

      audioService.resetSleepTimerExpired();
      expect(audioService.isSleepTimerExpired()).toBeFalsy();
    });

    test('should stop playlist when sleep timer expires', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);

      audioService.markSleepTimerExpired();

      // Trigger track completion
      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 100));

      // Should stop instead of advancing to next track
      const playlistInfo = audioService.getPlaylistInfo();
      expect(playlistInfo.isPlaylistMode).toBeFalsy();

      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
    });

    test('should reset sleep timer when starting new playlist', async () => {
      audioService.markSleepTimerExpired();
      expect(audioService.isSleepTimerExpired()).toBeTruthy();

      await audioService.playPlaylist([testTrack, testTrack2]);

      expect(audioService.isSleepTimerExpired()).toBeFalsy();
    });

    // The hook's own expiry is a JS timer, which a backgrounded app does not
    // run on time. The track-finish event still arrives, so the deadline has to
    // be enforced there.
    test('stops at the end of a track once the deadline has passed, without the hook', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);
      audioService.setSleepDeadline(Date.now() - 1);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeFalsy();
      expect(mockPlayTransitionSound).not.toHaveBeenCalled();
    });

    test('a deadline still ahead lets the queue advance', async () => {
      await audioService.playPlaylist([testTrack, testTrack2]);
      audioService.setSleepDeadline(Date.now() + 60_000);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeTruthy();
      expect(mockPlayTransitionSound).toHaveBeenCalled();
    });

    test('a new timer forgets the previous expiry, and a spent deadline does not stop the next queue', async () => {
      audioService.markSleepTimerExpired();
      audioService.setSleepDeadline(Date.now() + 60_000);
      expect(audioService.isSleepTimerExpired()).toBeFalsy();

      audioService.setSleepDeadline(Date.now() - 1);
      await audioService.playPlaylist([testTrack, testTrack2]);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeTruthy();
    });
  });

  describe('Playlist replaced mid-advance', () => {
    test('an advance parked on the transition sound does not touch a playlist started meanwhile', async () => {
      const otherTrack = { ...testTrack, id: 'other-1', title: 'Other' };
      const otherTrack2 = { ...testTrack2, id: 'other-2', title: 'Other 2' };
      let releaseTransition: () => void = () => undefined;
      mockPlayTransitionSound.mockImplementationOnce(
        () =>
          new Promise<void>(resolve => {
            releaseTransition = resolve;
          }),
      );

      await audioService.playPlaylist([testTrack, testTrack2]);
      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });
      await Promise.resolve();

      // The listener picks something else while the chime is still playing.
      await audioService.playPlaylist([otherTrack, otherTrack2]);
      const playsBefore = mockPlayer.play.mock.calls.length;

      releaseTransition();
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(mockPlayer.play.mock.calls.length).toBe(playsBefore);
      expect(audioService.getStatus().currentTrack?.id).toBe('other-1');
      expect(audioService.getPlaylistInfo().currentIndex).toBe(0);
    });
  });

  describe('Status Updates and Subscriptions', () => {
    test('should notify subscribers of status changes', async () => {
      const listener = jest.fn<(status: AudioStatus) => void>();
      const unsubscribe = audioService.subscribe(listener);

      await audioService.play(testTrack);

      expect(listener).toHaveBeenCalled();
      const lastCall = listener.mock.calls[listener.mock.calls.length - 1][0];
      expect(lastCall.playing).toBeTruthy();
      expect(lastCall.currentTrack).toEqual(testTrack);

      unsubscribe();
    });

    test('should allow multiple subscribers', async () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();

      audioService.subscribe(listener1);
      audioService.subscribe(listener2);

      await audioService.play(testTrack);

      expect(listener1).toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();
    });

    test('should unsubscribe correctly', async () => {
      const listener = jest.fn<(status: AudioStatus) => void>();
      const unsubscribe = audioService.subscribe(listener);

      await audioService.play(testTrack);
      const callCountBefore = listener.mock.calls.length;

      unsubscribe();

      await audioService.stop();
      const callCountAfter = listener.mock.calls.length;

      // Should not receive stop event
      expect(callCountAfter).toBe(callCountBefore);
    });

    test('should handle listener errors gracefully', async () => {
      const badListener = jest.fn((..._args: unknown[]) => {
        throw new Error('Listener error');
      });
      const goodListener = jest.fn();

      audioService.subscribe(badListener);
      audioService.subscribe(goodListener);

      await audioService.play(testTrack);

      // Good listener should still be called despite bad listener error
      expect(goodListener).toHaveBeenCalled();
    });

    test('should update status from native playback events', async () => {
      await audioService.play(testTrack);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];

      // Simulate native status update
      eventHandler({
        playing: true,
        currentTime: 10,
        duration: 120,
        isLoaded: true,
        isBuffering: false,
        playbackState: 'ready',
        timeControlStatus: 'playing',
      });

      const status = audioService.getStatus();
      expect(status.currentTime).toBe(10);
      expect(status.duration).toBe(120);
      expect(status.isLoaded).toBeTruthy();
      expect(status.playbackState).toBe('ready');
    });

    test('should handle invalid time values in native events', async () => {
      await audioService.play(testTrack);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];

      // Simulate invalid values
      eventHandler({
        currentTime: NaN,
        duration: Infinity,
      });

      const status = audioService.getStatus();
      expect(status.currentTime).toBe(0);
      expect(status.duration).toBe(0);
    });

    test('should detect track completion from didJustFinish', async () => {
      await audioService.play(testTrack);

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];

      eventHandler({
        didJustFinish: true,
        duration: 120,
      });

      const status = audioService.getStatus();
      expect(status.playing).toBeFalsy();
      expect(status.didJustFinish).toBeTruthy();
      expect(status.currentTime).toBe(120);
    });
  });

  describe('Memory Cleanup', () => {
    test('should cleanup resources on destroy', async () => {
      await audioService.play(testTrack);

      await audioService.destroy();

      expect(mockPlayer.pause).toHaveBeenCalled();
      expect(mockPlayer.remove).toHaveBeenCalled();
      expect(mockSetIsAudioActiveAsync).toHaveBeenCalledWith(false);

      // destroy() cleans up resources but doesn't reset status (by design)
      // Future play() calls would fail since player is destroyed
    });

    test('should remove all listeners on destroy', async () => {
      const listener = jest.fn<(status: AudioStatus) => void>();
      audioService.subscribe(listener);

      await audioService.destroy();
      await audioService.play(testTrack);

      // Listener should not receive events after destroy
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    test('recovers from iOS OSStatus -50 by configuring a minimal mode before activation', async () => {
      mockSetAudioModeAsync.mockRejectedValueOnce(new Error('OSStatus error -50.'));
      expect(await audioService.play(testTrack)).toBe(true);
      expect(mockSetAudioModeAsync.mock.calls[1]?.[0]).toEqual({
        playsInSilentMode: true,
        interruptionMode: 'doNotMix',
      });
      expect(mockSetAudioModeAsync.mock.invocationCallOrder[1]).toBeLessThan(
        mockSetIsAudioActiveAsync.mock.invocationCallOrder[0]!,
      );
      expect(mockHandleError).not.toHaveBeenCalled();
    });

    test('falls back to the ambient mode only when iOS rejects plain playback too', async () => {
      mockSetAudioModeAsync
        .mockRejectedValueOnce(new Error('OSStatus error -50.'))
        .mockRejectedValueOnce(new Error('OSStatus error -50.'));
      expect(await audioService.play(testTrack)).toBe(true);
      expect(mockSetAudioModeAsync.mock.calls[2]?.[0]).toEqual({
        playsInSilentMode: false,
        interruptionMode: 'doNotMix',
      });
    });

    test('should handle preconfigureAudioSession before first play', async () => {
      await audioService.preconfigureAudioSession();

      expect(mockSetAudioModeAsync).toHaveBeenCalled();

      // Should not reconfigure on play
      mockSetAudioModeAsync.mockClear();
      await audioService.play(testTrack);

      expect(mockSetAudioModeAsync).not.toHaveBeenCalled();
    });

    test('should throttle audio session activation calls', async () => {
      await audioService.play(testTrack);

      const firstCallCount = mockSetIsAudioActiveAsync.mock.calls.length;

      // Immediately play another track (within 5s throttle window)
      await audioService.play(testTrack2);

      const secondCallCount = mockSetIsAudioActiveAsync.mock.calls.length;

      // Should not have made additional activation call due to throttling
      expect(secondCallCount).toBe(firstCallCount);
    });

    test('should handle stop when no player exists', async () => {
      await expect(audioService.stop()).resolves.not.toThrow();
    });

    // A review session claims the record-capable category once and holds it for
    // its whole life (VoiceGradingProvider.acquireSession), so that no card pays
    // for a category change between its prompt ending and its microphone
    // opening. play() used to take that category back on every call, which
    // meant every prompt and every revealed answer silently undid the session.
    //
    // What the release was protecting against — the app recording its own
    // playback — is handled a level up: the capture window is closed while the
    // prompt plays and buffers outside a window are discarded.
    test('does not release the recording session when playback starts', async () => {
      await audioService.setRecordingSessionEnabled(true);
      mockSetAudioModeAsync.mockClear();
      mockCreateAudioPlayer.mockClear();

      await audioService.play(testTrack);

      const releasedRecording = mockSetAudioModeAsync.mock.calls.some(
        call => (call[0] as { allowsRecording?: boolean } | undefined)?.allowsRecording === false,
      );
      expect(releasedRecording).toBe(false);
      expect(mockCreateAudioPlayer).toHaveBeenCalled();
    });

    // react-native-audio-api configures the SAME AVAudioSession directly, so
    // this flag can describe a session that no longer exists: a foreground /
    // interruption reopen puts it back on .playAndRecord (and, with iOS raw mode
    // on, mode .measurement) without coming through here. Every guard that
    // restores playback shape is an equality check on the flag, so a stale one
    // silently disables all of them — which is how a backgrounded review came
    // back with prompts nobody could hear. A teardown must be able to insist.
    test('re-applies the playback mode when forced, even if the flag agrees', async () => {
      await audioService.setRecordingSessionEnabled(false);
      mockSetAudioModeAsync.mockClear();

      await audioService.setRecordingSessionEnabled(false);
      expect(mockSetAudioModeAsync).not.toHaveBeenCalled();

      await audioService.setRecordingSessionEnabled(false, { force: true });
      expect(mockSetAudioModeAsync).toHaveBeenCalledWith(
        expect.objectContaining({ allowsRecording: false }),
      );
    });

    test('delegates iOS restore but still restores playback after an unsuccessful open', async () => {
      await audioService.setRecordingSessionEnabled(true, { deferToRecorder: true });
      expect(audioService.isRecordingSessionEnabled).toBe(true);
      expect(mockSetAudioModeAsync).not.toHaveBeenCalled();

      // Even if the recorder never opens, ownership must allow the next prompt
      // to reclaim playback (including raw measurement-mode failures).
      await audioService.setRecordingSessionEnabled(false);
      expect(mockSetAudioModeAsync).toHaveBeenCalledWith(
        expect.objectContaining({ allowsRecording: false }),
      );
      expect(mockSetIsAudioActiveAsync).toHaveBeenCalledWith(true);
    });

    test('forced recovery grants recording despite previously delegated ownership', async () => {
      await audioService.setRecordingSessionEnabled(true, { deferToRecorder: true });
      await audioService.setRecordingSessionEnabled(true, { force: true, deferToRecorder: true });
      expect(mockSetAudioModeAsync).toHaveBeenCalledWith(
        expect.objectContaining({ allowsRecording: true }),
      );
    });

    test('keeps the existing recording grant on Android', async () => {
      Platform.OS = 'android';
      await audioService.setRecordingSessionEnabled(true, { deferToRecorder: true });
      expect(mockSetAudioModeAsync).toHaveBeenCalledWith(
        expect.objectContaining({ allowsRecording: true }),
      );
    });

    test('leaves the audio mode alone when no recording session is held', async () => {
      await audioService.preconfigureAudioSession();
      mockSetAudioModeAsync.mockClear();

      await audioService.play(testTrack);

      expect(mockSetAudioModeAsync).not.toHaveBeenCalled();
    });

    test('should handle playlist error and return false', async () => {
      mockCreateAudioPlayer.mockImplementation(() => {
        throw new Error("Call to function 'AudioPlayer.constructor' has been rejected.");
      });

      const success = await audioService.playPlaylist([testTrack, testTrack2]);
      expect(success).toBeFalsy();

      // A player that cannot be constructed is terminal: one attempt, no
      // session-reset retry and no cache self-heal round trip.
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);

      // Playlist mode is dropped rather than left open over a playlist that
      // can never start, which would strand the MiniPlayer on screen.
      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeFalsy();
    });

    test('a first track that fails for good stops the playlist and says so once', async () => {
      mockCreateAudioPlayer.mockReturnValue({
        ...mockPlayer,
        play: jest.fn((..._args: unknown[]) => {
          throw new Error('Player not ready');
        }),
      } as unknown as AudioPlayer);
      mockHandleError.mockClear();

      const success = await audioService.playPlaylist([testTrack, testTrack2]);

      expect(success).toBeFalsy();
      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeFalsy();
      expect(audioService.getStatus().currentTrack).toBeNull();
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          showToast: true,
          toastMessage: STRINGS.FAILED_TO_LOAD_AUDIO_TRACKS,
          // The track's own failure was reported; the stop is only its
          // consequence (OPENARABIC-TE).
          captureSentry: false,
          networkFailure: false,
        }),
      );
    });

    test('stops the playlist rather than walking it when no player can be constructed', async () => {
      await audioService.playPlaylist([testTrack, testTrack2, testTrack3]);
      mockCreateAudioPlayer.mockClear();

      // The device loses the ability to build a player part-way through.
      mockCreateAudioPlayer.mockImplementation(() => {
        throw new Error("Call to function 'AudioPlayer.constructor' has been rejected.");
      });

      const eventHandler = mockPlayer.addListener.mock.calls[0][1];
      eventHandler({ didJustFinish: true });

      await new Promise(resolve => setTimeout(resolve, 200));

      // Exactly one attempt for track 2 — no retry, and no skip onwards into
      // track 3, which would fail in precisely the same way.
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeFalsy();
    });
  });

  describe('Playback intent', () => {
    /** A player whose source finishes loading only when the test says so. */
    function createLoadingPlayer() {
      const listeners: StatusListener[] = [];
      const player = {
        ...mockPlayer,
        play: jest.fn(),
        pause: jest.fn(),
        addListener: jest.fn((event: string, callback: StatusListener) => {
          if (event === 'playbackStatusUpdate') listeners.push(callback);
          return { remove: jest.fn() };
        }),
      };
      return {
        player,
        emit: (status: PlayerStatus) => listeners.forEach(listener => listener(status)),
        // The status subscription first, then the ready wait.
        isWaitingForReady: () => listeners.length >= 2,
      };
    }

    /** Let an in-flight play reach its ready wait: the session comes first. */
    async function flushUntil(condition: () => boolean): Promise<void> {
      for (let i = 0; i < 50 && !condition(); i++) {
        await new Promise(resolve => setImmediate(resolve));
      }
      expect(condition()).toBe(true);
    }

    test('a pause while the source loads is honoured once it is ready', async () => {
      const { player, emit, isWaitingForReady } = createLoadingPlayer();
      mockCreateAudioPlayer.mockReturnValueOnce(player as unknown as AudioPlayer);

      const started = audioService.playPlaylist([testTrack, testTrack2]);
      await flushUntil(isWaitingForReady);

      // The MiniPlayer shows Pause for a loading track, so the toggle pauses.
      expect(await audioService.togglePause()).toBe(true);
      emit({ isLoaded: true, playbackState: 'ready' });

      // The deferred native play used to win here and start the track anyway.
      expect(await started).toBe(true);
      expect(player.play).not.toHaveBeenCalled();
      const status = audioService.getStatus();
      expect(status.currentTrack?.id).toBe(testTrack.id);
      expect(isArticleAudioPaused(status)).toBe(true);
    });

    test('a pause while the source loads can be taken back', async () => {
      const { player, emit, isWaitingForReady } = createLoadingPlayer();
      mockCreateAudioPlayer.mockReturnValueOnce(player as unknown as AudioPlayer);
      const started = audioService.playPlaylist([testTrack]);
      await flushUntil(isWaitingForReady);

      await audioService.togglePause();
      expect(isArticleAudioPaused(audioService.getStatus())).toBe(true);
      await audioService.togglePause();
      expect(isArticleAudioPaused(audioService.getStatus())).toBe(false);
      emit({ isLoaded: true, playbackState: 'ready' });

      expect(await started).toBe(true);
      expect(player.play).toHaveBeenCalledTimes(1);
    });

    test('resuming a track paused during its load starts it and takes the lock screen', async () => {
      const { player, emit, isWaitingForReady } = createLoadingPlayer();
      mockCreateAudioPlayer.mockReturnValueOnce(player as unknown as AudioPlayer);

      const started = audioService.playPlaylist([testTrack, testTrack2]);
      await flushUntil(isWaitingForReady);
      audioService.pause();
      emit({ isLoaded: true, playbackState: 'ready' });
      await started;

      expect(await audioService.resume()).toBe(true);
      expect(player.play).toHaveBeenCalledTimes(1);
      // Never started, so it never took the lock screen — without which
      // Android stops backgrounded playback.
      expect(player.setActiveForLockScreen).toHaveBeenCalledTimes(1);
    });

    test('the toggle resumes a paused track', async () => {
      await audioService.playPlaylist([testTrack]);
      audioService.pause();
      // The native side reports the pause.
      mockPlayer.addListener.mock.calls[0][1]({
        playing: false,
        isLoaded: true,
        isBuffering: false,
        playbackState: 'ready',
      });
      mockPlayer.play.mockClear();

      expect(await audioService.togglePause()).toBe(true);
      expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    });
  });

  describe('A stream that cannot arrive', () => {
    /** A player whose source never loads: no ready event, never `isLoaded`. */
    const neverReadyPlayer = () => ({
      ...mockPlayer,
      addListener: jest.fn((..._args: unknown[]) => ({ remove: jest.fn() })),
    });

    /** A player the native side fails because the device is offline. */
    const offlinePlayer = () => ({
      ...mockPlayer,
      addListener: jest.fn((event: string, callback: StatusListener) => {
        if (event === 'playbackStatusUpdate') {
          process.nextTick(() =>
            callback({
              isLoaded: false,
              error: 'The Internet connection appears to be offline.',
            }),
          );
        }
        return { remove: jest.fn() };
      }),
    });

    // OPENARABIC-NF, -P3: offline, the cache hands the player the remote URL,
    // and it times out waiting for bytes that cannot come.
    test('a remote source that never became ready is the connection, not a Sentry error', async () => {
      mockCreateAudioPlayer.mockReturnValue(neverReadyPlayer() as unknown as AudioPlayer);
      mockHandleError.mockClear();

      expect(await audioService.play(testTrack, { readyTimeoutMs: 10 })).toBe(false);

      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Player ready timeout - audio may be corrupted or unavailable',
        }),
        expect.objectContaining({ showToast: false, networkFailure: true }),
      );
    });

    test('a cached file that never became ready is still reported', async () => {
      mockCreateAudioPlayer.mockReturnValue(neverReadyPlayer() as unknown as AudioPlayer);
      mockHandleError.mockClear();

      const cachedTrack = { ...testTrack, audioUrl: 'file:///cache/audio1.mp3' };
      expect(await audioService.play(cachedTrack, { readyTimeoutMs: 10 })).toBe(false);

      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ networkFailure: false }),
      );
    });

    test('a native network error on a stream is the connection too', async () => {
      mockCreateAudioPlayer.mockReturnValue(offlinePlayer() as unknown as AudioPlayer);
      mockHandleError.mockClear();

      expect(await audioService.playPlaylist([testTrack, testTrack2])).toBe(false);

      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'SourceLoadError' }),
        expect.objectContaining({ networkFailure: true }),
      );
      // The stop toast says it was the connection, and is no Sentry event.
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Playlist stopped after repeated track playback failures',
        }),
        expect.objectContaining({ showToast: true, captureSentry: false, networkFailure: true }),
      );
    });

    test('offline, the rest of the streamed tracks are skipped instead of each timing out', async () => {
      await audioService.playPlaylist([testTrack, testTrack2, testTrack3]);
      const firstPlayerListener = mockPlayer.addListener.mock.calls[0]?.[1];
      mockCreateAudioPlayer.mockClear();
      mockCreateAudioPlayer.mockReturnValue(offlinePlayer() as unknown as AudioPlayer);
      jest.mocked(NetInfo.fetch).mockResolvedValue(createNetInfoStateMock(false));
      mockHandleError.mockClear();

      // Track 1 ends; track 2's stream fails offline; track 3 is never tried.
      firstPlayerListener?.({ didJustFinish: true });
      await new Promise(resolve => setTimeout(resolve, 200));

      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
      expect(mockCreateAudioPlayer).toHaveBeenCalledWith(testTrack2.audioUrl, expect.anything());
      expect(audioService.getPlaylistInfo().isPlaylistMode).toBeFalsy();
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Playlist stopped after repeated track playback failures',
        }),
        expect.objectContaining({ networkFailure: true }),
      );
    });
  });

  describe('Failure contracts', () => {
    test('pause and resume report a native failure instead of throwing', async () => {
      await audioService.playPlaylist([testTrack]);
      mockHandleError.mockClear();

      mockPlayer.pause.mockImplementationOnce(() => {
        throw new Error('native pause failed');
      });
      expect(audioService.pause()).toBe(false);
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ toastMessage: STRINGS.AUDIO_PAUSE_FAILED }),
      );

      mockPlayer.play.mockImplementationOnce(() => {
        throw new Error('native play failed');
      });
      await expect(audioService.resume()).resolves.toBe(false);
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ toastMessage: STRINGS.AUDIO_RESUME_FAILED }),
      );
    });

    test('stop resolves whether it stopped', async () => {
      await audioService.playPlaylist([testTrack]);

      await expect(audioService.stop()).resolves.toBe(true);
    });

    test('a native load error fails the play at once, with no session reset and no toast', async () => {
      const failingPlayer = {
        ...mockPlayer,
        addListener: jest.fn((event: string, callback: StatusListener) => {
          if (event === 'playbackStatusUpdate') {
            process.nextTick(() =>
              callback({ isLoaded: false, playbackState: 'failed', error: 'Cannot open file' }),
            );
          }
          return { remove: jest.fn() };
        }),
      };
      mockCreateAudioPlayer.mockReturnValue(failingPlayer as unknown as AudioPlayer);
      mockHandleError.mockClear();

      // A remote source: waiting for readiness instead would sit out the 20 s
      // streaming budget, far past this test's own timeout.
      expect(await audioService.play(testTrack)).toBe(false);

      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
      expect(failingPlayer.play).not.toHaveBeenCalled();
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'SourceLoadError' }),
        expect.objectContaining({ showToast: false }),
      );
    });

    test('a cached file that fails to load is healed straight away', async () => {
      const failingPlayer = {
        ...mockPlayer,
        addListener: jest.fn((event: string, callback: StatusListener) => {
          if (event === 'playbackStatusUpdate') {
            process.nextTick(() => callback({ isLoaded: false, error: 'Corrupt file' }));
          }
          return { remove: jest.fn() };
        }),
      };
      mockCreateAudioPlayer
        .mockReturnValueOnce(failingPlayer as unknown as AudioPlayer)
        .mockReturnValue(mockPlayer as unknown as AudioPlayer);
      jest.mocked(audioCache.getAudio).mockResolvedValue('file:///cache/audio1-fresh.mp3');
      const cachedTrack = {
        ...testTrack,
        audioUrl: 'file:///cache/audio1.mp3',
        sourceUrl: testTrack.audioUrl,
      };

      expect(await audioService.playPlaylist([cachedTrack, testTrack2])).toBe(true);

      expect(audioCache.invalidate).toHaveBeenCalledWith(testTrack.audioUrl);
      // The bad player and the healed one — no session-reset retry between.
      expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(2);
      expect(mockCreateAudioPlayer).toHaveBeenLastCalledWith(
        'file:///cache/audio1-fresh.mp3',
        expect.anything(),
      );
    });
  });

  describe('Queue position in the status', () => {
    test('follows the queue and leaves with it', async () => {
      await audioService.playPlaylist([testTrack, testTrack2, testTrack3]);
      expect(audioService.getStatus().queue).toEqual({ index: 0, total: 3 });

      mockPlayer.addListener.mock.calls[0][1]({ didJustFinish: true });
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(audioService.getStatus().queue).toEqual({ index: 1, total: 3 });

      await audioService.stop();
      expect(audioService.getStatus().queue).toBeNull();
    });

    test('a single track is not a queue', async () => {
      await audioService.play(testTrack);

      expect(audioService.getStatus().queue).toBeNull();
    });
  });

  /** A player of its own, so a test can tell which one was touched. */
  function createReadyPlayer() {
    const listeners: StatusListener[] = [];
    const player = {
      ...mockPlayer,
      isLoaded: true,
      play: jest.fn(),
      pause: jest.fn(),
      remove: jest.fn(),
      release: jest.fn(),
      seekTo: jest.fn(async (..._args: unknown[]) => undefined),
      clearLockScreenControls: jest.fn(),
      addListener: jest.fn((_event: string, callback: StatusListener) => {
        listeners.push(callback);
        return { remove: () => void listeners.splice(listeners.indexOf(callback), 1) };
      }),
    };
    mockCreateAudioPlayer.mockReturnValueOnce(player as unknown as AudioPlayer);
    return {
      player,
      emit: (status: PlayerStatus) => [...listeners].forEach(listener => listener(status)),
    };
  }

  describe('Other apps keep their sound', () => {
    test('opening the app and returning to it never activate the audio session', async () => {
      const addEventListener = jest.mocked(AppState.addEventListener);
      addEventListener.mockReturnValue({ remove: jest.fn() });

      await audioService.preconfigureAudioSession();
      addEventListener.mock.calls[0]?.[1]('active');
      await new Promise(resolve => setImmediate(resolve));

      expect(mockSetAudioModeAsync).toHaveBeenCalledTimes(2);
      expect(mockSetIsAudioActiveAsync).not.toHaveBeenCalled();
    });

    test('leaving the app with an article paused does not take the session back', async () => {
      const addEventListener = jest.mocked(AppState.addEventListener);
      addEventListener.mockReturnValue({ remove: jest.fn() });
      const { emit } = createReadyPlayer();
      await audioService.playPlaylist([testTrack]);
      audioService.pause();
      emit({ playing: false, isLoaded: true, isBuffering: false });
      mockSetIsAudioActiveAsync.mockClear();

      addEventListener.mock.calls[0]?.[1]('background');
      await new Promise(resolve => setImmediate(resolve));

      expect(mockSetIsAudioActiveAsync).not.toHaveBeenCalled();
    });
  });

  describe('Releasing players', () => {
    test('a finished clip is released when the next one starts', async () => {
      const word: EnhancedAudioTrack = { id: 'word-1', audioUrl: 'file:///w.mp3', title: 'w' };
      const first = createReadyPlayer();
      createReadyPlayer();
      await audioService.play(word);
      await audioService.play({ ...word, id: 'word-2' });

      expect(first.player.release).toHaveBeenCalledTimes(1);
    });

    test('a queue track is kept until the next one has the lock screen', async () => {
      const [first, second, third] = [
        createReadyPlayer(),
        createReadyPlayer(),
        createReadyPlayer(),
      ];
      await audioService.playPlaylist([testTrack]);
      await audioService.playPlaylist([testTrack2]);
      // Releasing the owner of the lock-screen entry removes the entry.
      expect(first.player.remove).toHaveBeenCalledTimes(1);
      expect(first.player.release).not.toHaveBeenCalled();

      await audioService.playPlaylist([testTrack3]);
      expect(first.player.release).toHaveBeenCalledTimes(1);
      expect(second.player.release).not.toHaveBeenCalled();

      await audioService.stop();
      expect(second.player.release).toHaveBeenCalledTimes(1);
      expect(third.player.release).toHaveBeenCalledTimes(1);
    });
  });

  describe('A stream that breaks off', () => {
    test('holds the article where it stopped, and resuming starts from there', async () => {
      const broken = createReadyPlayer();
      await audioService.playPlaylist([testTrack]);
      broken.emit({ playing: true, isLoaded: true, currentTime: 42, duration: 300 });
      broken.emit({ playing: false, isLoaded: false, error: 'Source error', currentTime: 42 });

      const held = audioService.getStatus();
      expect(isArticleAudioPaused(held)).toBe(true);
      expect(held.currentTime).toBe(42);

      const next = createReadyPlayer();
      expect(await audioService.togglePause()).toBe(true);
      expect(next.player.seekTo).toHaveBeenCalledWith(42);
      expect(next.player.play).toHaveBeenCalledTimes(1);
      expect(audioService.getStatus().currentTime).toBe(42);
    });

    test('says so without another wait while still offline, and keeps the place', async () => {
      const broken = createReadyPlayer();
      await audioService.playPlaylist([testTrack]);
      broken.emit({ playing: true, isLoaded: true, currentTime: 42, duration: 300 });
      broken.emit({ playing: false, isLoaded: false, error: 'Source error' });
      mockCreateAudioPlayer.mockClear();
      mockHandleError.mockClear();
      jest.mocked(NetInfo.fetch).mockResolvedValue(createNetInfoStateMock(false));

      expect(await audioService.resume()).toBe(false);
      expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ networkFailure: true }),
      );
      expect(audioService.getStatus().currentTime).toBe(42);
    });
  });

  test('a broken-off article survives a failed retry and still resumes in place', async () => {
    const broken = createReadyPlayer();
    await audioService.playPlaylist([testTrack]);
    broken.emit({ playing: true, isLoaded: true, currentTime: 42, duration: 300 });
    broken.emit({ playing: false, isLoaded: false, error: 'Source error' });

    mockCreateAudioPlayer.mockImplementationOnce(() => {
      throw new Error('no player');
    });
    expect(await audioService.togglePause()).toBe(false);
    const held = audioService.getStatus();
    expect(held.currentTrack?.id).toBe(testTrack.id);
    expect(isArticleAudioPaused(held)).toBe(true);
    expect(held.currentTime).toBe(42);

    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 120_000);
    const next = createReadyPlayer();
    expect(await audioService.togglePause()).toBe(true);
    expect(next.player.seekTo).toHaveBeenCalledWith(42);
    expect(next.player.play).toHaveBeenCalledTimes(1);
  });

  describe('A word over an article', () => {
    test('pauses the article for the word and carries on after it', async () => {
      const article = createReadyPlayer();
      await audioService.playPlaylist([testTrack]);
      article.emit({ playing: true, isLoaded: true, currentTime: 42 });
      article.player.play.mockClear();

      const clip = createReadyPlayer();
      const played = audioService.playOverArticle('file:///w.mp3');
      await new Promise(resolve => setTimeout(resolve, 40));
      expect(article.player.pause).toHaveBeenCalledTimes(1);
      expect(clip.player.play).toHaveBeenCalledTimes(1);
      article.emit({ playing: false, isLoaded: true, currentTime: 42 });

      clip.emit({ didJustFinish: true });
      await played;
      expect(clip.player.release).toHaveBeenCalledTimes(1);
      expect(article.player.play).toHaveBeenCalledTimes(1);
      expect(article.player.remove).not.toHaveBeenCalled();
    });

    test('leaves a paused article paused', async () => {
      const article = createReadyPlayer();
      await audioService.playPlaylist([testTrack]);
      audioService.pause();
      article.emit({ playing: false, isLoaded: true, currentTime: 42 });
      article.player.play.mockClear();

      const clip = createReadyPlayer();
      const played = audioService.playOverArticle('file:///w.mp3');
      await new Promise(resolve => setTimeout(resolve, 40));
      clip.emit({ didJustFinish: true });
      await played;

      expect(article.player.play).not.toHaveBeenCalled();
      expect(audioService.getStatus().currentTrack?.id).toBe(testTrack.id);
    });
  });

  test('a queued track cached since the list was built plays from disk', async () => {
    const getCachedPath = jest
      .spyOn(audioCache, 'getCachedPath')
      .mockResolvedValue('file:///cache/a.mp3');
    await audioService.playPlaylist([{ ...testTrack, sourceUrl: testTrack.audioUrl }]);

    expect(getCachedPath).toHaveBeenCalledWith(testTrack.audioUrl);
    expect(mockCreateAudioPlayer).toHaveBeenLastCalledWith(
      'file:///cache/a.mp3',
      expect.anything(),
    );
  });

  test('registers its AppState listener once, however often the session is reconfigured', async () => {
    const addEventListener = jest.mocked(AppState.addEventListener);
    addEventListener.mockReturnValue({ remove: jest.fn() });
    await audioService.preconfigureAudioSession();
    const onAppStateChange = addEventListener.mock.calls[0]?.[1];

    // A return to the foreground reconfigures from inside this very listener.
    onAppStateChange?.('active');
    await new Promise(resolve => setImmediate(resolve));

    expect(mockSetAudioModeAsync).toHaveBeenCalledTimes(2);
    expect(addEventListener).toHaveBeenCalledTimes(1);
  });
});
