import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { delay, withTimeout } from '@/utils/async';
import { isRemoteAudioUrl } from '@/utils/cacheUtils';
import { toError } from '@/utils/toError';
import { handleError } from '@/utils/errorHandling';
import { onlineManager } from '@tanstack/react-query';
import { isNetworkFailure } from '@/utils/networkErrors';
import { countDiag, isSessionActive, mark } from '@/utils/reviewDiagnostics';
import { STORAGE_KEYS } from '@/constants/storageKeys';

// One-time sweep flag (key naming mirrors the onboarding/notification keys).
// Files downloaded by the pre-overhaul implementation streamed straight into
// their final cache path, so a dropped connection could leave a truncated but
// non-empty file that the size>0 check treats as a valid hit forever. The
// temp-file download flow only protects writes made AFTER that overhaul —
// anything already on disk is untrusted and is deleted exactly once.
const LEGACY_CACHE_SWEEP_STORAGE_KEY = STORAGE_KEYS.AUDIO_CACHE_LEGACY_SWEEP;

/** Last path segment, for readable diagnostics without dumping signed URLs. */
function basename(url: string): string {
  const withoutQuery = url.split('?')[0] ?? url;
  return withoutQuery.slice(withoutQuery.lastIndexOf('/') + 1);
}

export interface GetAudioOptions {
  /**
   * Play-time mode: a single download attempt with a short timeout instead of
   * the patient multi-retry sequence. Use wherever a user is waiting on the
   * sound right now; the session preloader uses the default patient mode.
   */
  quick?: boolean;
}

class AudioCacheManager {
  private readonly cacheDir = new Directory(Paths.cache, 'audio');
  // In-memory cache to reduce file system checks
  private memoryCache = new Map<string, { path: string; timestamp: number }>();
  private readonly MEMORY_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private readonly MAX_MEMORY_CACHE_SIZE = 50; // Limit to prevent unbounded growth
  // Per-attempt download bounds, there to stop a stalled connection from hanging
  // callers (iOS URLSession would otherwise wait 60s+ before giving up). A quick
  // download has a total budget: somebody is waiting for it. A patient one is
  // given up only once no bytes have arrived for this long. It can be a whole
  // article, which a fixed limit cut off and started over on a slow connection.
  private readonly DOWNLOAD_STALL_MS = 15000;
  private readonly QUICK_DOWNLOAD_TIMEOUT_MS = 6000;
  // Track pending downloads to prevent duplicate requests for same file
  private activeLookups = new Set<Promise<unknown>>();
  private privacyCleanup?: Promise<void>;
  private pendingDownloads = new Map<string, Promise<string>>();
  // Background (session-preload) downloads self-throttle through this gate so
  // a burst of prefetch requests can never hold every native connection slot
  // and starve a `quick` request for the card on screen right now. `quick`
  // downloads never touch this gate — they always call downloadFileAsync
  // immediately, which is the whole point: the card the learner is looking at
  // must never queue behind words they haven't reached yet. Found via a stress
  // session where a ~38-file background preload burst left the current card's
  // "quick" fetch waiting 3-4s just to START downloading, blowing the player's
  // ~5s ready deadline on nearly every card for the rest of the session.
  private readonly MAX_CONCURRENT_BACKGROUND_DOWNLOADS = 3;
  private backgroundDownloadSlotsInUse = 0;
  private backgroundDownloadWaiters: (() => void)[] = [];
  // Memoized one-time legacy sweep (see LEGACY_CACHE_SWEEP_STORAGE_KEY)
  private legacySweepPromise: Promise<void> | null = null;
  // url → cache key. generateCacheKey is an async native crypto call and runs
  // before the memory cache can even be consulted, so a warm practice session
  // was paying one native round trip per file per lookup. The mapping is a pure
  // function of the URL, so it can be memoized for the process lifetime.
  private cacheKeys = new Map<string, string>();

  constructor() {
    this.ensureCacheDirectoryExists();
  }

  /**
   * One-time purge of files written by the pre-overhaul cache implementation
   * (potentially truncated/poisoned — see LEGACY_CACHE_SWEEP_STORAGE_KEY).
   */
  private async sweepLegacyCacheFiles(): Promise<void> {
    const alreadySwept = await AsyncStorage.getItem(LEGACY_CACHE_SWEEP_STORAGE_KEY);
    if (alreadySwept) {
      return;
    }

    // Directory#list() is synchronous and throws when the directory is
    // missing — a missing cache dir simply has nothing to sweep.
    if (this.cacheDir.exists) {
      for (const entry of this.cacheDir.list()) {
        entry.delete();
      }
      this.memoryCache.clear();
    }

    // Only mark swept after every deletion succeeded — a partial sweep
    // retries on the next launch instead of trusting leftover files forever.
    await AsyncStorage.setItem(LEGACY_CACHE_SWEEP_STORAGE_KEY, 'true');
  }

  /**
   * Lazily run the legacy sweep exactly once per app session, before the
   * cache serves its first file. A failed sweep must never break audio: the
   * error is logged (not silently swallowed) and getAudio proceeds; the flag
   * stays unset so the next launch retries the sweep.
   */
  private ensureLegacySweep(): Promise<void> {
    if (!this.legacySweepPromise) {
      this.legacySweepPromise = this.sweepLegacyCacheFiles().catch(async (error: unknown) => {
        await handleError(error, { showToast: false });
      });
    }
    return this.legacySweepPromise;
  }

  /**
   * Evict oldest entries if memory cache exceeds max size
   * Uses FIFO eviction since Map maintains insertion order
   */
  private evictIfNeeded(): void {
    while (this.memoryCache.size > this.MAX_MEMORY_CACHE_SIZE) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey) {
        this.memoryCache.delete(oldestKey);
      } else {
        break;
      }
    }
  }

  /**
   * Ensure the cache directory exists. Synchronous, like every Directory#create:
   * it throws rather than rejects, and `idempotent` makes an existing directory
   * a no-op instead of an error.
   */
  private ensureCacheDirectoryExists(): void {
    try {
      this.cacheDir.create({ intermediates: true, idempotent: true });
    } catch (error) {
      void handleError(error, { showToast: false });
    }
  }

  /**
   * Generate a cache key from URL
   */
  private async generateCacheKey(url: string): Promise<string> {
    const memoized = this.cacheKeys.get(url);
    if (memoized) {
      return memoized;
    }

    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.MD5, url);
    // Extract file extension from URL if available
    const pathname = new URL(url).pathname;
    const extension = /\.([a-z0-9]{1,10})$/i.exec(pathname)?.[1] ?? 'mp3';
    const cacheKey = `${hash}.${extension}`;
    // Older builds used the last dot in the entire URL. A signed URL could
    // therefore leave a complete offline download under its signature suffix.
    const legacyExtension = url.slice(url.lastIndexOf('.') + 1).split('?', 1)[0];
    if (
      legacyExtension &&
      legacyExtension !== extension &&
      /^[a-z0-9_=&-]+$/i.test(legacyExtension)
    ) {
      const legacyFile = new File(this.cacheDir, `${hash}.${legacyExtension}`);
      const destination = new File(this.cacheDir, cacheKey);
      if (legacyFile.exists && legacyFile.size > 0 && !destination.exists) {
        legacyFile.rename(cacheKey);
      }
    }
    this.cacheKeys.set(url, cacheKey);
    if (this.cacheKeys.size > this.MAX_MEMORY_CACHE_SIZE) {
      const oldest = this.cacheKeys.keys().next();
      if (!oldest.done) this.cacheKeys.delete(oldest.value);
    }
    return cacheKey;
  }

  /**
   * Get cached audio file path if it exists
   */
  private async getCachedFilePath(url: string): Promise<string | null> {
    try {
      const cacheKey = await this.generateCacheKey(url);

      // Check memory cache first for better performance
      const memoryEntry = this.memoryCache.get(cacheKey);
      if (memoryEntry) {
        const isFresh = Date.now() - memoryEntry.timestamp < this.MEMORY_CACHE_TTL;
        if (isFresh) {
          return memoryEntry.path;
        }
        // Prune expired entry to cap memory growth
        this.memoryCache.delete(cacheKey);
      }

      const cachedFile = new File(this.cacheDir, cacheKey);
      if (cachedFile.exists) {
        if (cachedFile.size > 0) {
          // Update memory cache
          this.memoryCache.set(cacheKey, { path: cachedFile.uri, timestamp: Date.now() });
          this.evictIfNeeded();
          return cachedFile.uri;
        }
        // Zero-byte artifact from an interrupted write — purge and re-download
        try {
          cachedFile.delete();
        } catch {
          // Best-effort cleanup; a re-download will overwrite it anyway
        }
      }
      // Ensure any stale memory entry is removed
      this.memoryCache.delete(cacheKey);
      return null;
    } catch (error) {
      await handleError(error, { showToast: false });
      return null;
    }
  }

  /** Blocks until a background-download slot is free; `quick` callers never call this. */
  private async acquireBackgroundDownloadSlot(): Promise<void> {
    if (this.backgroundDownloadSlotsInUse < this.MAX_CONCURRENT_BACKGROUND_DOWNLOADS) {
      this.backgroundDownloadSlotsInUse++;
      return;
    }
    await new Promise<void>(resolve => this.backgroundDownloadWaiters.push(resolve));
  }

  /** Hands the freed slot to the longest-waiting queued background download, if any. */
  private releaseBackgroundDownloadSlot(): void {
    const next = this.backgroundDownloadWaiters.shift();
    if (next) next();
    else this.backgroundDownloadSlotsInUse--;
  }

  /**
   * Download and cache audio file with retry logic.
   *
   * Downloads land in a temp file that is validated and then moved into the
   * final cache path. Android streams straight into the destination file, so
   * downloading to the final path directly would leave a truncated file behind
   * on a dropped connection — which getCachedFilePath would then treat as a
   * valid cache hit forever (the "this word never plays" bug).
   */
  private async cacheAudio(url: string, quick: boolean = false): Promise<string> {
    this.ensureCacheDirectoryExists();

    const cacheKey = await this.generateCacheKey(url);
    const cachedFile = new File(this.cacheDir, cacheKey);

    const maxRetries = quick ? 0 : 2; // patient: 2 retries = 3 total attempts
    const timeoutMs = quick ? this.QUICK_DOWNLOAD_TIMEOUT_MS : this.DOWNLOAD_STALL_MS;

    for (let attempt = 0; ; attempt++) {
      if (attempt > 0) await delay(1000 * attempt);
      if (!onlineManager.isOnline()) {
        if (quick) return url;
        // Never occupy a transfer slot or consume a retry while offline.
        const { promise, resolve } = Promise.withResolvers<boolean>();
        const unsubscribe = onlineManager.subscribe(online => {
          if (online) resolve(true);
        });
        try {
          if (!(await withTimeout(promise, timeoutMs, () => false))) return url;
        } finally {
          unsubscribe();
        }
      }
      const tempFile = new File(
        this.cacheDir,
        `${cacheKey}.tmp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      );
      const attemptStartedAt = Date.now();
      let watchdog: ReturnType<typeof setTimeout> | undefined;

      try {
        if (!quick) await this.acquireBackgroundDownloadSlot();
        try {
          if (this.privacyCleanup) return url;
          // Armed only once the transfer is about to start. Armed earlier it
          // also counted the retry backoff and the wait for a background
          // slot, so a download queued behind a preload burst could be
          // aborted before it had sent a byte — and spend every retry that
          // way. Its reason is not a string, so expo-file-system rejects with
          // its own AbortError ("The operation was aborted."), which the
          // retry classification below reads as a network error.
          const controller = new AbortController();
          const arm = () => setTimeout(() => controller.abort(), timeoutMs);
          watchdog = arm();
          await File.downloadFileAsync(url, tempFile, {
            idempotent: true,
            signal: controller.signal,
            ...(!quick && {
              onProgress: () => {
                clearTimeout(watchdog);
                watchdog = arm();
              },
            }),
          });
        } finally {
          clearTimeout(watchdog);
          if (!quick) this.releaseBackgroundDownloadSlot();
        }

        if (!tempFile.exists || tempFile.size <= 0) {
          throw new Error('Download failed - file is missing or empty after download');
        }

        await tempFile.move(cachedFile, { overwrite: true });

        // Update memory cache
        this.memoryCache.set(cacheKey, { path: cachedFile.uri, timestamp: Date.now() });
        this.evictIfNeeded();
        if (isSessionActive()) {
          const ms = Date.now() - attemptStartedAt;
          countDiag({ networkDownloads: 1, networkMs: ms });
          mark('cache.download.ok', { url: basename(url), ms, attempt, quick });
        }
        return cachedFile.uri;
      } catch (error) {
        try {
          if (tempFile.exists) tempFile.delete();
        } catch {
          // Best-effort temp cleanup — an orphaned .tmp file is never served
        }

        if (isSessionActive()) {
          countDiag({ networkFailures: 1 });
          mark('cache.download.fail', {
            url: basename(url),
            ms: Date.now() - attemptStartedAt,
            attempt,
            message: toError(error).message,
          });
        }
        if (attempt >= maxRetries || !isNetworkFailure(error)) throw error;
      }
    }
  }

  /**
   * Get audio file - returns cached path if available, otherwise downloads and caches
   * For local files, returns the original URL without caching
   */
  private trackLookup<T>(lookup: Promise<T>): Promise<T> {
    this.activeLookups.add(lookup);
    return lookup.finally(() => {
      this.activeLookups.delete(lookup);
    });
  }

  getAudio(url: string, options: GetAudioOptions = {}): Promise<string> {
    if (this.privacyCleanup) return Promise.resolve(url);
    return this.trackLookup(this.loadAudio(url, options));
  }

  private async loadAudio(url: string, options: GetAudioOptions): Promise<string> {
    try {
      // Don't cache local files - return them directly
      if (!isRemoteAudioUrl(url)) {
        return url;
      }

      // Purge untrusted pre-overhaul cache files before serving anything
      // (one-time; never rejects — see ensureLegacySweep)
      await this.ensureLegacySweep();

      // First check if we have it cached
      const cachedPath = await this.getCachedFilePath(url);
      if (cachedPath) {
        countDiag({ cacheHits: 1 });
        return cachedPath;
      }

      // Check if download is already in progress for this URL
      const pendingDownload = this.pendingDownloads.get(url);
      if (pendingDownload) {
        if (isSessionActive()) mark('cache.await-inflight', { url: basename(url) });
        // Reuse the existing download promise instead of starting a new download
        if (!options.quick) return await pendingDownload;

        // A quick caller is the card on screen. The download it is joining may
        // be a patient one still queued for a background slot with three
        // attempts ahead of it, so it joins on its own budget and otherwise
        // falls back to the remote URL — what a quick miss returns anyway. The
        // patient download carries on and fills the cache for next time.
        return await withTimeout(pendingDownload, this.QUICK_DOWNLOAD_TIMEOUT_MS, () => url);
      }

      // A miss during a live review session means the preloader did not get
      // here first — the session is about to make a network call the user can
      // hear as a delay. Loud on purpose.
      if (isSessionActive()) {
        mark('cache.MISS.network', { url: basename(url), quick: options.quick ?? false });
      }

      // Cache miss - start download and track it
      const downloadPromise = this.cacheAudio(url, options.quick ?? false).catch(
        async (error: unknown) => {
          await handleError(error, { showToast: false });
          return url;
        },
      );
      this.pendingDownloads.set(url, downloadPromise);

      try {
        const result = await downloadPromise;
        return result;
      } finally {
        // Clean up pending download tracking regardless of success/failure
        if (this.pendingDownloads.get(url) === downloadPromise) this.pendingDownloads.delete(url);
      }
    } catch (error) {
      await handleError(error, { showToast: false });
      // Return original URL on failed download as fallback
      return url;
    }
  }

  /**
   * Cache-hit-only lookup: returns the local path if the file is already on
   * disk, otherwise null. NEVER downloads.
   *
   * For long-form audio (a several-minute article) the caller usually wants to
   * start playing NOW and let expo-audio stream the remote URL, rather than
   * block on a full download first. This lets them prefer the local copy when
   * it exists without paying for it when it doesn't.
   *
   * Local (non-remote) sources are already playable as-is, so they come back
   * unchanged rather than reporting a miss.
   */
  getCachedPath(url: string): Promise<string | null> {
    if (this.privacyCleanup) return Promise.resolve(null);
    return this.trackLookup(this.lookupCachedPath(url));
  }

  private async lookupCachedPath(url: string): Promise<string | null> {
    try {
      if (!isRemoteAudioUrl(url)) {
        return url;
      }
      await this.ensureLegacySweep();
      return await this.getCachedFilePath(url);
    } catch (error) {
      await handleError(error, { showToast: false });
      return null;
    }
  }

  /**
   * Warm the cache for a URL in the background. Fire-and-forget: resolves when
   * the file has landed (or failed), and never rejects. Use after handing a
   * remote URL to the player so the NEXT play of that track is local.
   */
  async prefetch(url: string): Promise<void> {
    try {
      await this.getAudio(url);
    } catch {
      // Best-effort warming — a failure just means the next play streams again
    }
  }

  /**
   * Drop a cached entry so the next getAudio() re-downloads it.
   *
   * Self-heal hook for playback: a cached file that fails to load is almost
   * always a corrupt/partial download, and without purging it the same broken
   * file would be served on every future play of that word.
   */
  invalidate(url: string): Promise<void> {
    if (this.privacyCleanup) return Promise.resolve();
    return this.trackLookup(this.removeCachedFile(url));
  }

  private async removeCachedFile(url: string): Promise<void> {
    try {
      if (!isRemoteAudioUrl(url)) {
        return;
      }
      const cacheKey = await this.generateCacheKey(url);
      this.memoryCache.delete(cacheKey);
      const cachedFile = new File(this.cacheDir, cacheKey);
      if (cachedFile.exists) {
        cachedFile.delete();
      }
    } catch (error) {
      await handleError(error, { showToast: false });
    }
  }

  /**
   * Clear all cached audio files
   */
  clearLearnerCache(): Promise<void> {
    // Track callers from before even the first disk read. A quick download
    // can replace an older transfer in the per-URL deduplication map.
    this.privacyCleanup ??= Promise.allSettled(this.activeLookups)
      .then(() => this.clearCache())
      .finally(() => {
        this.privacyCleanup = undefined;
      });
    return this.privacyCleanup;
  }

  async clearCache(): Promise<void> {
    try {
      if (this.cacheDir.exists) {
        this.cacheDir.delete();
        this.ensureCacheDirectoryExists();
      }
      // Clear memory cache and pending downloads
      this.memoryCache.clear();
      this.pendingDownloads.clear();
      this.cacheKeys.clear();
    } catch (error) {
      await handleError(error);
      throw error;
    }
  }

  /**
   * Cache size in bytes. The directory reports its own total — null when it
   * does not exist or cannot be read — synchronously, like the rest of the
   * Directory API.
   */
  getCacheSize(): number {
    return this.cacheDir.size ?? 0;
  }
}

// Export singleton instance
export const audioCache = new AudioCacheManager();
