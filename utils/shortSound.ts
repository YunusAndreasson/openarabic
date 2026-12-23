import { createAudioPlayer, type AudioSource } from 'expo-audio';

const LOAD_POLL_MS = 16;

interface ShortSoundOptions {
  /**
   * Gives up after this long. The end-of-clip event is not guaranteed, and
   * something always waits on it.
   */
  maxMs: number;
  /**
   * Runs once the clip is loaded, immediately before it sounds. Without it the
   * clip is asked to play at once and sounds as soon as it can.
   */
  onReady?: () => void;
}

export interface ShortSound {
  /** Resolves when the clip has ended, failed, been stopped or run out of time. Never rejects. */
  readonly finished: Promise<undefined>;
  /** Cuts the clip off. */
  readonly stop: () => void;
}

/**
 * Plays a clip on a player of its own, so whatever `simpleAudioService` holds
 * stays where it is. Throws only if the native player cannot be created.
 */
export function startShortSound(
  source: AudioSource,
  { maxMs, onReady }: ShortSoundOptions,
): ShortSound {
  const player = createAudioPlayer(source, { updateInterval: 100, keepAudioSessionActive: true });
  const { promise: finished, resolve } = Promise.withResolvers<undefined>();
  let started = false;
  let over = false;
  let loadPoll: ReturnType<typeof setInterval> | undefined;

  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    clearInterval(loadPoll);
    // However it settled, nothing of this sound outlives it. `release` is what
    // frees Android's player and its media session; `remove` only forgets them.
    try {
      subscription.remove();
      player.remove();
      player.release();
    } catch {
      // The native side let go of it first.
    }
    resolve(undefined);
  };
  const start = () => {
    if (started || over) return;
    started = true;
    clearInterval(loadPoll);
    try {
      onReady?.();
      player.play();
    } catch {
      end();
    }
  };

  const limit = setTimeout(end, maxMs);
  // Finished means the native end-of-clip event, not a `playing` flip from true
  // to false: a flip also happens on an interruption, and is missed entirely
  // when the first status update already reads not-playing.
  const subscription = player.addListener('playbackStatusUpdate', status => {
    if (status.didJustFinish || status.error) end();
    else if (status.isLoaded) start();
  });
  // A cached clip can load before the listener is attached, and its "loaded"
  // event is then never sent (see waitForPlayerReady in services/audioPlayer).
  if (onReady) {
    loadPoll = setInterval(() => {
      if (player.isLoaded) start();
    }, LOAD_POLL_MS);
  } else {
    start();
  }

  return { finished, stop: end };
}
