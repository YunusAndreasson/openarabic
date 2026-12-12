import { useCallback, useEffect, useRef, useState } from 'react';

import { clearPreloadedSource, preload } from 'expo-audio';

import { audioCache } from '@/services/audioCache';
import type { StudyWord } from '@/types/vocabulary.types';
import { delay, withTimeout } from '@/utils/async';
import { mark as diagMark, span as diagSpan } from '@/utils/reviewDiagnostics';
import { generateStorageUrl } from '@/utils/storageUtils';
import { toError } from '@/utils/toError';

// Only the Arabic disk lookup gates the first card. On a slow connection
// playback can stream directly while the cache continues filling.
const FIRST_CARD_DEADLINE_MS = 1200;
const NATIVE_WINDOW_WORDS = 3;

/**
 * Hard cap on the whole background preload. Bounds the work rather than the
 * user's wait — nothing is blocked on it — but a stalled download shouldn't
 * keep a batch loop alive for the rest of the session.
 */
const PRELOAD_DEADLINE_MS = 45000;

/** Files fetched at once by the background loop. */
const BATCH_SIZE = 5;
/** Breather between batches, so downloads leave headroom for live playback. */
const BATCH_DELAY = 100;

// Serialize operations on a single native URI across quick exits and restarts.
// A late preload must finish before its clear, and that clear before a requeue.
const nativeOperations = new Map<string, Promise<void>>();
function enqueueNative(path: string, operation: () => Promise<void>): Promise<void> {
  const prior = nativeOperations.get(path);
  const next = (prior ?? Promise.resolve()).then(operation).catch(() => {
    // Native buffering is optional. Disk playback is still available.
  });
  nativeOperations.set(path, next);
  void next.then(() => {
    if (nativeOperations.get(path) === next) nativeOperations.delete(path);
  });
  return next;
}

class ReviewBuffers {
  private wanted = new Set<string>();
  private owned = new Map<string, string>();

  update(currentWord: StudyWord | null, words: StudyWord[], paths: Map<string, string>) {
    const roots = new Set<number>();
    const wanted = new Set<string>();
    const include = (word: StudyWord) => {
      if (roots.has(word.root_id)) return;
      roots.add(word.root_id);
      for (const url of audioUrlsForWord(word)) wanted.add(url);
    };
    if (currentWord) include(currentWord);
    for (const word of words) {
      include(word);
      if (roots.size === NATIVE_WINDOW_WORDS) break;
    }
    this.wanted = wanted;
    for (const url of this.owned.keys()) {
      if (!wanted.has(url)) void this.drop(url);
    }
    for (const url of wanted) {
      const path = paths.get(url);
      if (path) this.warm(url, path);
    }
  }

  warm(url: string, path: string) {
    if (!this.wanted.has(url) || this.owned.has(url)) return;
    this.owned.set(url, path);
    void enqueueNative(path, async () => {
      if (this.owned.get(url) === path) await preload(path);
    });
  }

  drop(url: string) {
    const path = this.owned.get(url);
    this.owned.delete(url);
    if (path) return enqueueNative(path, () => clearPreloadedSource(path));
    return Promise.resolve();
  }

  clear() {
    this.wanted.clear();
    for (const url of this.owned.keys()) void this.drop(url);
  }
}

interface UseAudioPreloaderReturn {
  /** True only while the first card's audio is being fetched. Blocks the UI. */
  isPreloading: boolean;
  /**
   * The session may start: the first card's audio is cached (or gave up).
   * The remaining files keep downloading in the background, so this is NOT
   * "everything is done" — it's "nothing is waiting on us any more".
   */
  isReady: boolean;
  /** Read a disk hit. Playback may also consume the opening prompt's single
   * direct-stream fallback, avoiding a second wait on the same download. */
  resolveCached: (url: string, forPlayback?: boolean) => string | undefined;
  /** Drop a resolved path after its file failed to play, so the next attempt
   *  goes back through the cache (and its re-download). */
  forgetCached: (url: string) => Promise<void>;
}

/** Both audio files for one word, in play order (prompt first, meaning second). */
function audioUrlsForWord(word: StudyWord): string[] {
  const urls: string[] = [];
  if (word.root?.audio_url) {
    const arabic = generateStorageUrl('audio', word.root.audio_url);
    if (arabic) urls.push(arabic);
  }
  if (word.root?.audio_url_en) {
    const english = generateStorageUrl('audio', word.root.audio_url_en);
    if (english) urls.push(english);
  }
  return urls;
}

/** Warm disk across the queue while keeping only nearby clips in native memory. */
export const useAudioPreloader = (
  wordQueue: StudyWord[],
  isSessionComplete: boolean,
  currentWord: StudyWord | null = wordQueue[0] ?? null,
): UseAudioPreloaderReturn => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready'>('idle');
  const isPreloading = status === 'loading';
  const isReady = status === 'ready';

  // Track if audio has been preloaded to prevent infinite loops
  const hasPreloadedRef = useRef(false);
  // Track the actual word content to prevent unnecessary preloading
  const lastPreloadedWordsRef = useRef<string>('');
  // Every word this session has already handed to a preload pass. The queue
  // grows as the session refills its working set from the backlog, so "have we
  // fetched this word yet" can no longer be answered by comparing whole queues.
  const preloadedIdsRef = useRef(new Set<number>());
  // Bumped whenever a session ends or the hook unmounts, so a background batch
  // loop from the previous session stops instead of writing state into the next.
  const runIdRef = useRef(0);
  // Remote url → the local file this session downloaded for it. See
  // `resolveCached`: this is the answer the play path used to go and ask
  // audioCache for all over again, on every single card.
  const resolvedPathsRef = useRef(new Map<string, string>());
  const [buffers] = useState(() => new ReviewBuffers());
  const firstMiss = useRef<string | null>(null);

  // The heap snapshot can include the current word at startup and omit it
  // after a grade. Use the actual card first and deduplicate by root.
  useEffect(() => {
    if (!isSessionComplete) {
      buffers.update(currentWord, wordQueue, resolvedPathsRef.current);
    }
  }, [buffers, currentWord, wordQueue, isSessionComplete]);

  const cacheOne = useCallback(
    async (url: string, isStale: () => boolean, quick = false): Promise<void> => {
      try {
        const localPath = await audioCache.getAudio(url, { quick });
        // A failed download resolves to the remote url itself, which is not a
        // cached file and must not be recorded as one — the play path's self-heal
        // is gated on the two differing. Guard the value as well: although the
        // cache contract returns a string, an invalid native/mock result should
        // be treated as a miss rather than passed into expo-audio.
        if (!localPath || localPath === url) return;
        // A route exit may happen while the disk lookup is in flight. Do not turn
        // its late result into a native allocation owned by a dead review.
        if (isStale()) return;

        resolvedPathsRef.current.set(url, localPath);
        buffers.warm(url, localPath);
      } catch {
        // Playback can fall back to streaming.
      }
    },
    [buffers],
  );

  const resolveCached = useCallback((url: string, forPlayback = false) => {
    const path = resolvedPathsRef.current.get(url);
    if (forPlayback && firstMiss.current === url) {
      firstMiss.current = null;
      return path ?? url;
    }
    return path;
  }, []);

  const forgetCached = useCallback(
    (url: string) => {
      resolvedPathsRef.current.delete(url);
      return buffers.drop(url);
    },
    [buffers],
  );

  /**
   * Fetch a list of URLs a few at a time, behind whatever is on screen.
   *
   * Shared by the session's own background pass and by the top-up that follows
   * a queue refill, because they want identical behaviour: bounded concurrency,
   * a breather between batches, a deadline on the whole loop, and an abort as
   * soon as the run they belong to is superseded.
   */
  const cacheInBatches = useCallback(
    async (
      urls: string[],
      isStale: () => boolean,
      deadlineMs: number,
    ): Promise<{ batched: number; abandoned: boolean; deadlineHit: boolean }> => {
      let deadlineHit = false;
      const { promise: expired, resolve: expire } = Promise.withResolvers<undefined>();
      const deadline = setTimeout(() => {
        deadlineHit = true;
        expire(undefined);
      }, deadlineMs);

      let batched = 0;
      try {
        for (let i = 0; i < urls.length; i += BATCH_SIZE) {
          if (deadlineHit || isStale()) {
            return { batched, abandoned: true, deadlineHit };
          }
          batched += Math.min(BATCH_SIZE, urls.length - i);

          const batch = urls.slice(i, i + BATCH_SIZE);
          // A single download (including retries) can outlast the entire
          // budget. Let the cache finish it without holding this loop open.
          await Promise.race([Promise.all(batch.map(url => cacheOne(url, isStale))), expired]);
          if (deadlineHit || isStale()) {
            return { batched, abandoned: true, deadlineHit };
          }

          if (i + BATCH_SIZE < urls.length) {
            await Promise.race([delay(BATCH_DELAY), expired]);
          }
        }
        return { batched, abandoned: false, deadlineHit };
      } finally {
        clearTimeout(deadline);
      }
    },
    [cacheOne],
  );

  const preloadSessionAudio = useCallback(
    async (words: StudyWord[]) => {
      if (!words.length) return;

      const runId = ++runIdRef.current;
      const isStale = (): boolean => runId !== runIdRef.current;

      setStatus('loading');

      // Collect all unique audio URLs, first word first — the priority slice
      // below relies on that ordering. A Set does the de-duplication: the
      // previous `includes` scan re-walked the whole list for every file, and
      // the two partitioning filters below did it twice more.
      const audioUrls = [...new Set(words.flatMap(audioUrlsForWord))];
      const totalUrls = audioUrls.length;

      if (audioUrls.length === 0) {
        setStatus('ready');
        return;
      }

      const arabic = words[0]?.root?.audio_url;
      const prompt = arabic ? generateStorageUrl('audio', arabic) : null;
      const backgroundUrls = audioUrls.filter(url => url !== prompt);

      diagMark('preload.start', {
        words: words.length,
        files: totalUrls,
        priority: prompt ? 1 : 0,
        background: backgroundUrls.length,
      });
      const endFirstCard = diagSpan('preload.first-card');
      const endAll = diagSpan('preload.background');

      const opening = prompt ? cacheOne(prompt, isStale, true) : null;
      const background = cacheInBatches(backgroundUrls, isStale, PRELOAD_DEADLINE_MS);
      if (opening) await withTimeout(opening, FIRST_CARD_DEADLINE_MS, () => undefined);
      endFirstCard({ files: prompt ? 1 : 0 });
      if (isStale()) return;
      firstMiss.current = prompt && !resolvedPathsRef.current.has(prompt) ? prompt : null;
      setStatus('ready');

      const { batched, abandoned, deadlineHit } = await background;
      endAll({ files: batched, of: backgroundUrls.length, abandoned, deadlineHit });
    },
    [cacheInBatches, cacheOne],
  );

  /**
   * Cache the audio for words that joined the queue after the session started.
   *
   * The session drains the whole due backlog now, refilling its working set a
   * chunk at a time (see useFSRS), so `wordQueue` grows mid-session. The initial
   * pass is gated on `!isReady` and re-arms only on completion, which used to be
   * correct — the queue only ever shrank. It no longer is: without this, every
   * word past the first chunk would reach the screen with nothing cached and
   * fall back to the play-time network path.
   *
   * Deliberately does NOT bump `runIdRef` or touch `isPreloading` / `isReady`.
   * It shares the session's run id so it dies with the session, and
   * nothing is waiting on it — the loading gate belongs to the first card alone
   * and must not reappear because the queue topped itself up.
   */
  const topUpSessionAudio = useCallback(
    async (words: StudyWord[]) => {
      if (!words.length) return;

      const runId = runIdRef.current;
      const isStale = (): boolean => runId !== runIdRef.current;

      const urls = [...new Set(words.flatMap(audioUrlsForWord))].filter(
        url => !resolvedPathsRef.current.has(url),
      );
      if (urls.length === 0) return;

      diagMark('preload.topup', { words: words.length, files: urls.length });
      const endTopUp = diagSpan('preload.topup');
      const { batched, abandoned, deadlineHit } = await cacheInBatches(
        urls,
        isStale,
        PRELOAD_DEADLINE_MS,
      );
      endTopUp({ files: batched, of: urls.length, abandoned, deadlineHit });
    },
    [cacheInBatches],
  );

  // Effect: Preload audio when session starts
  useEffect(() => {
    const shouldPreload = currentWord !== null && !isPreloading && !isSessionComplete && !isReady;

    if (!shouldPreload) return;
    const words = [currentWord, ...wordQueue.filter(word => word.root_id !== currentWord.root_id)];

    // Generate unique key for current word queue to detect changes
    const currentWords = words.map(w => w.root_id).join(',');

    // Skip if we've already preloaded this exact set of words
    if (hasPreloadedRef.current && lastPreloadedWordsRef.current === currentWords) {
      return;
    }

    hasPreloadedRef.current = true;
    lastPreloadedWordsRef.current = currentWords;
    words.forEach(word => preloadedIdsRef.current.add(word.root_id));

    const preloadPromise = preloadSessionAudio(words);
    // preloadSessionAudio increments the run id synchronously before its first
    // await, so this identifies exactly the detached pass we just launched.
    const runId = runIdRef.current;
    void preloadPromise.catch((error: unknown) => {
      diagMark('preload.error', { message: toError(error).message });
      if (runId === runIdRef.current) {
        setStatus('ready');
      }
    });
  }, [currentWord, wordQueue, isPreloading, isSessionComplete, isReady, preloadSessionAudio]);

  // Effect: cache words that joined the queue after the session started.
  //
  // Runs on every advance (the queue is republished each grade), so it filters
  // by id rather than re-fetching a set it has already seen. Gated on isReady so
  // it can never race the opening pass — before that, the pass above owns the
  // whole queue.
  useEffect(() => {
    if (!isReady || isSessionComplete) return;

    const seen = preloadedIdsRef.current;
    const fresh: StudyWord[] = [];
    if (currentWord && !seen.has(currentWord.root_id)) {
      seen.add(currentWord.root_id);
      fresh.push(currentWord);
    }
    for (const word of wordQueue) {
      if (seen.has(word.root_id)) continue;
      seen.add(word.root_id);
      fresh.push(word);
    }
    if (fresh.length === 0) return;

    void topUpSessionAudio(fresh).catch((error: unknown) => {
      diagMark('preload.topup-error', { message: toError(error).message });
    });
  }, [currentWord, wordQueue, isReady, isSessionComplete, topUpSessionAudio]);

  // Reset preload flag and clear native preloaded sources when session completes
  useEffect(() => {
    if (isSessionComplete) {
      hasPreloadedRef.current = false;
      lastPreloadedWordsRef.current = '';
      preloadedIdsRef.current.clear();
      // Stop any background batch loop still running for the finished session,
      // including a top-up — they share this id precisely so one bump kills all
      // of them.
      runIdRef.current++;
      // Resolved paths belong to the session that downloaded them. The files
      // survive on disk, but the next chunk re-preloads its own set and this
      // map should not accumulate across them.
      resolvedPathsRef.current.clear();
      firstMiss.current = null;
      buffers.clear();
      // Resets local readiness so the next session can re-arm preloading.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus('idle');
    }
  }, [buffers, isSessionComplete]);

  // Unmount: stop the background loop so it can't outlive the review screen.
  useEffect(() => {
    const runId = runIdRef;
    const resolvedPaths = resolvedPathsRef;
    const started = hasPreloadedRef;
    return () => {
      runId.current++;
      resolvedPaths.current.clear();
      started.current = false;
      buffers.clear();
    };
  }, [buffers]);

  return {
    isPreloading,
    isReady,
    resolveCached,
    forgetCached,
  };
};
