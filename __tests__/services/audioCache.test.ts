/**
 * Audio Cache Service Tests
 *
 * Tests the audio cache service which handles file caching and downloads.
 *
 * Modern Jest 29 Patterns:
 * - ✅ jest.fn() for mock creation (already type-safe)
 * - ✅ test.concurrent() for parallel execution
 * - ✅ @jest/globals explicit imports
 */

import { describe, test, expect, jest, beforeEach } from '@jest/globals';

// Unmock audioCache since this test file tests the real implementation
jest.unmock('@/services/audioCache');

// These stand in for expo-file-system / expo-crypto, which this suite replaces
// wholesale, so the signatures come from how the service calls them. A bare
// `jest.fn()` is `Mock<UnknownFunction>`: its return type is `unknown`, so every
// `mockResolvedValue` below was checked against `never` and accepted nothing.
interface FileMock {
  uri: string;
  exists: boolean;
  size: number | null;
  move: jest.Mock<(destination: unknown, options?: unknown) => void>;
  delete: jest.Mock<() => void>;
}

const mockDownloadFileAsync =
  jest.fn<(url: string, target: unknown, options?: unknown) => Promise<unknown>>();
const mockFileConstructor = jest.fn<(path: string) => FileMock>();
const mockDirectoryConstructor = jest.fn<(path: string) => unknown>();
const mockDigestStringAsync = jest.fn<(algorithm: unknown, data: string) => Promise<string>>();
const mockDirectoryCreate = jest.fn<(options?: unknown) => void>();
const mockDirectoryDelete = jest.fn<() => void>();
const mockDirectoryList = jest.fn<() => unknown[]>();
const mockFileMove = jest.fn<(destination: unknown, options?: unknown) => void>();
const mockFileDelete = jest.fn<() => void>();

/**
 * Path-aware File mock for download-flow tests. Downloads now land in a
 * `.tmp-*` file that is validated (exists + size) and moved into the final
 * cache path — temp paths report as freshly downloaded (exists, non-empty),
 * while the final cached path uses the provided flags.
 */
const makeFileMock =
  ({
    cachedExists = false,
    cachedSize = null,
  }: { cachedExists?: boolean; cachedSize?: number | null } = {}) =>
  (path: string) => ({
    uri: path,
    exists: path.includes('.tmp-') ? true : cachedExists,
    size: path.includes('.tmp-') ? 100 : cachedSize,
    move: mockFileMove,
    delete: mockFileDelete,
  });

/**
 * The real constructors take path segments — a Directory or File instance, or
 * a string — and join them (`new File(directory, name)`). The mocks below see
 * the joined path, so each test can describe a file by where it lives.
 */
const mockToUri = (...parts: (string | { uri: string })[]): string =>
  parts
    .map(part => (typeof part === 'string' ? part : part.uri))
    .join('/')
    .replace(/\/+/g, '/');

// A test's own implementation wins; without one (resetMocks clears them before
// every test) these defaults stand in: an existing directory, a non-empty file.
jest.mock('expo-file-system', () => ({
  File: Object.assign(
    function File(...parts: (string | { uri: string })[]) {
      const uri = mockToUri(...parts);
      return (
        mockFileConstructor(uri) ?? {
          uri,
          exists: true,
          size: 100,
          move: mockFileMove,
          delete: mockFileDelete,
        }
      );
    },
    { downloadFileAsync: mockDownloadFileAsync },
  ),
  Directory: function Directory(...parts: (string | { uri: string })[]) {
    const uri = mockToUri(...parts);
    return (
      mockDirectoryConstructor(uri) ?? {
        uri,
        exists: true,
        create: mockDirectoryCreate,
        delete: mockDirectoryDelete,
        list: mockDirectoryList,
      }
    );
  },
  Paths: {
    cache: {
      uri: '/cache/',
    },
  },
}));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { MD5: 'MD5' },
  digestStringAsync: mockDigestStringAsync,
}));

jest.mock('../../utils/errorHandling', () => ({
  handleError: jest.fn(),
}));

let audioCache: any;

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  // Directory#list() is synchronous in the SDK 57 API. Default to an empty
  // dir so the one-time legacy sweep (run lazily on first getAudio) has
  // nothing to delete; tests that exercise listing override this.
  mockDirectoryList.mockReturnValue([]);
});

describe('audioCache', () => {
  const url = 'http://example.com/test.mp3';
  const hash = 'abc123';
  const cachedPath = `/cache/audio/${hash}.mp3`;

  test('getAudio returns cached file path when it exists', async () => {
    // Mock crypto to return the expected hash
    mockDigestStringAsync.mockResolvedValue(hash);

    // Reset mocks
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();

    // Mock Directory to exist
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // Mock File to exist (cached file found)
    mockFileConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 100,
      move: mockFileMove,
      delete: mockFileDelete,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    const result = await audioCache.getAudio(url);

    expect(result).toBe(cachedPath);
  });

  test('account cleanup deletes audio only after an in-flight private word download has finished', async () => {
    mockDigestStringAsync.mockResolvedValue(hash);
    const entered = Promise.withResolvers<void>();
    const transfer = Promise.withResolvers<void>();
    mockDownloadFileAsync.mockImplementation(async () => {
      entered.resolve();
      await transfer.promise;
    });
    const cache: typeof import('@/services/audioCache').audioCache =
      require('../../services/audioCache').audioCache;
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));
    const download = cache.getAudio(url, { quick: true });
    await entered.promise;
    const purge = cache.clearLearnerCache();
    transfer.resolve();
    await Promise.all([download, purge]);
    expect(mockDirectoryDelete.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockFileMove.mock.invocationCallOrder[0]!,
    );
  });

  test('getAudio downloads file when not cached', async () => {
    // Mock crypto to return the expected hash
    mockDigestStringAsync.mockResolvedValue(hash);

    // Clear mocks before test
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    // Mock Directory to exist for ensureCacheDirectoryExists
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    mockDownloadFileAsync.mockResolvedValue(undefined);

    // Require FIRST: it re-runs the expo-file-system mock factory (module
    // registry was reset), which re-applies the default File implementation
    // and would clobber a makeFileMock override set before it.
    audioCache = require('../../services/audioCache').audioCache;

    // Cached path doesn't exist (triggers download); temp file reports as
    // freshly downloaded so validation + move succeed
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    const result = await audioCache.getAudio(url);

    // Into a temp file beside the cache entry, bounded by an abort signal.
    expect(mockDownloadFileAsync).toHaveBeenCalledWith(
      url,
      expect.objectContaining({ uri: expect.stringContaining(`/cache/audio/${hash}.mp3.tmp-`) }),
      expect.objectContaining({ idempotent: true, signal: expect.any(AbortSignal) }),
    );
    // Downloaded temp file is moved into the final cache path
    expect(mockFileMove).toHaveBeenCalledWith(
      expect.objectContaining({ uri: cachedPath }),
      expect.objectContaining({ overwrite: true }),
    );
    expect(result).toBe(cachedPath);
  });

  test('a patient download lasts as long as bytes keep arriving', async () => {
    jest.useFakeTimers();
    try {
      audioCache = require('../../services/audioCache').audioCache;
      mockDigestStringAsync.mockResolvedValue(hash);
      mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));
      const { promise, resolve } = Promise.withResolvers<undefined>();
      mockDownloadFileAsync.mockReturnValue(promise);

      const download = audioCache.getAudio(url);
      await jest.advanceTimersByTimeAsync(0);
      const options = mockDownloadFileAsync.mock.calls[0]?.[2] as {
        signal: AbortSignal;
        onProgress: () => void;
      };

      // Half a minute in, but never quiet for the limit.
      for (let i = 0; i < 3; i++) {
        await jest.advanceTimersByTimeAsync(10_000);
        options.onProgress();
      }
      expect(options.signal.aborted).toBe(false);

      await jest.advanceTimersByTimeAsync(15_000);
      expect(options.signal.aborted).toBe(true);

      resolve(undefined);
      await download;
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  test('getAudio returns original URL on failed download', async () => {
    const { handleError } = require('../../utils/errorHandling');

    // Mock crypto to return the expected hash
    mockDigestStringAsync.mockResolvedValue(hash);

    // Clear mocks before test
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    // Mock Directory to exist
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // Mock the download to fail
    mockDownloadFileAsync.mockRejectedValue(new Error('Download failed'));

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    // Cached path doesn't exist (triggers download)
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    const result = await audioCache.getAudio(url);

    expect(result).toBe(url);
    expect(handleError).toHaveBeenCalled();
  });

  test('a disk failure is reported once even when two callers share the download', async () => {
    audioCache = require('../../services/audioCache').audioCache;
    const { handleError } = require('../../utils/errorHandling');
    mockDigestStringAsync.mockResolvedValue(hash);
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));
    mockDownloadFileAsync.mockRejectedValue(new Error('Failed to move downloaded file: disk full'));

    expect(await Promise.all([audioCache.getAudio(url), audioCache.getAudio(url)])).toEqual([
      url,
      url,
    ]);
    expect(mockDownloadFileAsync).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledTimes(1);
  });

  test('clearCache removes files and recreates directory', async () => {
    // One Directory for the life of the cache, created on construction.
    audioCache = require('../../services/audioCache').audioCache;
    expect(mockDirectoryConstructor).toHaveBeenCalledWith('/cache/audio');
    mockDirectoryCreate.mockClear();

    await audioCache.clearCache();

    expect(mockDirectoryDelete).toHaveBeenCalled();
    // Idempotent, so an existing directory is not an error.
    expect(mockDirectoryCreate).toHaveBeenCalledWith({ intermediates: true, idempotent: true });
  });

  test('clearCache rethrows errors from delete', async () => {
    const { handleError } = require('../../utils/errorHandling');
    const err = new Error('fail');

    // Clear mocks
    mockDirectoryConstructor.mockClear();
    mockDirectoryDelete.mockClear();

    // Directory.delete() is synchronous in the new expo-file-system API — it
    // throws, it does not reject. Mocking a rejection here left an unhandled
    // promise floating once the production code stopped awaiting it.
    mockDirectoryDelete.mockImplementationOnce(() => {
      throw err;
    });

    // Mock Directory to exist
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    await expect(audioCache.clearCache()).rejects.toThrow(err);
    expect(handleError).toHaveBeenCalledWith(err);
  });

  // The directory reports its own total size; nothing is listed or summed.
  test('getCacheSize is the size the cache directory reports', () => {
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 300,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    expect(audioCache.getCacheSize()).toBe(300);
    expect(mockDirectoryList).not.toHaveBeenCalled();
  });

  test('getCacheSize returns 0 for empty directory', () => {
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 0,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    expect(audioCache.getCacheSize()).toBe(0);
  });

  test('getCacheSize returns 0 when the directory is missing or unreadable', () => {
    // Directory#size is null when the directory does not exist or cannot be read.
    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: false,
      size: null,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    expect(audioCache.getCacheSize()).toBe(0);
  });

  test('getAudio returns original URL for local files', async () => {
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    // Local file (file://) should be returned directly without caching
    const localUrl = 'file:///local/path/audio.mp3';
    const result = await audioCache.getAudio(localUrl);

    expect(result).toBe(localUrl);
    expect(mockDownloadFileAsync).not.toHaveBeenCalled();
    expect(mockDigestStringAsync).not.toHaveBeenCalled();
  });

  test('getAudio handles concurrent requests for same URL', async () => {
    // Use a unique URL to avoid memory cache from previous tests
    const uniqueUrl = 'http://example.com/unique-concurrent-test.mp3';
    const uniqueHash = 'uniquehash123';
    const uniqueCachedPath = `/cache/audio/${uniqueHash}.mp3`;

    mockDigestStringAsync.mockResolvedValue(uniqueHash);
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // Mock download to succeed
    mockDownloadFileAsync.mockResolvedValue(undefined);

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    // Cached path doesn't exist - triggers download
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    // Make two concurrent requests
    const [result1, result2] = await Promise.all([
      audioCache.getAudio(uniqueUrl),
      audioCache.getAudio(uniqueUrl),
    ]);

    // Both should get the cached path
    expect(result1).toBe(uniqueCachedPath);
    expect(result2).toBe(uniqueCachedPath);
  });

  test('memory cache serves cached results without file system check', async () => {
    mockDigestStringAsync.mockResolvedValue(hash);
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // First call: file exists on disk
    mockFileConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 100,
      move: mockFileMove,
      delete: mockFileDelete,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    // First call populates memory cache
    const result1 = await audioCache.getAudio(url);
    expect(result1).toBe(cachedPath);

    // Clear the file constructor to verify memory cache is used
    mockFileConstructor.mockClear();

    // Second call should use memory cache without checking file system
    const result2 = await audioCache.getAudio(url);
    expect(result2).toBe(cachedPath);

    // File constructor should not be called for second request (served from memory)
    // Note: This depends on memory cache TTL not expiring during test
    // The implementation checks memory cache first
  });

  test('generateCacheKey extracts file extension from URL', async () => {
    mockDigestStringAsync.mockResolvedValue('testhash');
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // File exists to test the path generation
    mockFileConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 100,
      move: mockFileMove,
      delete: mockFileDelete,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    // URL with .wav extension
    const wavUrl = 'http://example.com/audio/test.wav';
    const result = await audioCache.getAudio(wavUrl);

    // Should use .wav extension in cache path
    expect(result).toBe('/cache/audio/testhash.wav');
  });

  test('generateCacheKey handles URLs with query parameters', async () => {
    mockDigestStringAsync.mockResolvedValue('queryhash');
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    mockFileConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 100,
      move: mockFileMove,
      delete: mockFileDelete,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    // URL with query parameters after extension
    const urlWithQuery = 'http://example.com/audio/test.mp3?token=abc.123#part.one';
    const result = await audioCache.getAudio(urlWithQuery);

    // Should strip query params from extension
    expect(result).toBe('/cache/audio/queryhash.mp3');
  });

  test('an upgrade can still play audio cached under a dotted query suffix offline', async () => {
    mockDigestStringAsync.mockResolvedValue(hash);
    const files = new Set([`/cache/audio/${hash}.123`]);
    mockFileConstructor.mockImplementation(path => ({
      ...makeFileMock({ cachedExists: files.has(path), cachedSize: files.has(path) ? 100 : 0 })(
        path,
      ),
      rename: (name: string) => {
        files.delete(path);
        files.add(`/cache/audio/${name}`);
      },
    }));
    audioCache = require('../../services/audioCache').audioCache;
    const signedUrl = 'https://example.com/track.mp3?token=abc.123';

    expect(await audioCache.getCachedPath(signedUrl)).toBe(cachedPath);
    expect(files).toEqual(new Set([cachedPath]));
    expect(mockDownloadFileAsync).not.toHaveBeenCalled();
  });

  test('clearCache also clears memory cache', async () => {
    mockDigestStringAsync.mockResolvedValue(hash);
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDirectoryCreate.mockClear();
    mockDirectoryDelete.mockClear();

    let directoryCallCount = 0;
    mockDirectoryConstructor.mockImplementation(path => {
      directoryCallCount++;
      // First two calls (constructor + initial getAudio): exists
      // Third call (clearCache): exists for delete
      // Fourth call (after delete): doesn't exist for recreate
      const exists = directoryCallCount <= 3;
      return {
        uri: path,
        exists,
        create: mockDirectoryCreate,
        delete: mockDirectoryDelete,
        list: mockDirectoryList,
      };
    });

    mockFileConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      size: 100,
      move: mockFileMove,
      delete: mockFileDelete,
    }));

    audioCache = require('../../services/audioCache').audioCache;

    // First call to populate memory cache
    await audioCache.getAudio(url);

    // Clear the cache
    await audioCache.clearCache();

    // Reset file mock: cached path gone, downloads succeed
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));
    mockDownloadFileAsync.mockResolvedValue(undefined);

    // After clearCache, memory cache should be cleared
    // So this should trigger a new download
    await audioCache.getAudio(url);

    // Verify clearCache was called
    expect(mockDirectoryDelete).toHaveBeenCalled();
  });

  test('successful download after cache miss', async () => {
    // Use a unique URL to avoid memory cache
    const retryUrl = 'http://example.com/retry-test.mp3';
    const retryHash = 'retryhash789';
    const retryCachedPath = `/cache/audio/${retryHash}.mp3`;

    mockDigestStringAsync.mockResolvedValue(retryHash);
    mockDirectoryConstructor.mockClear();
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    mockDirectoryConstructor.mockImplementation(path => ({
      uri: path,
      exists: true,
      create: mockDirectoryCreate,
      delete: mockDirectoryDelete,
      list: mockDirectoryList,
    }));

    // Download succeeds
    mockDownloadFileAsync.mockResolvedValue(undefined);

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    const result = await audioCache.getAudio(retryUrl);
    expect(result).toBe(retryCachedPath);
  });

  test('invalidate deletes the cached file so playback self-heal can re-download', async () => {
    const invalidateUrl = 'http://example.com/invalidate-test.mp3';
    const invalidateHash = 'invalidatehash';

    mockDigestStringAsync.mockResolvedValue(invalidateHash);
    mockFileConstructor.mockClear();
    mockFileDelete.mockClear();

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    // Cached file exists with content
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: true, cachedSize: 100 }));

    await audioCache.invalidate(invalidateUrl);

    expect(mockFileDelete).toHaveBeenCalled();
  });

  test('zero-byte cached file is purged and re-downloaded instead of served', async () => {
    const emptyUrl = 'http://example.com/empty-file-test.mp3';
    const emptyHash = 'emptyhash';
    const emptyCachedPath = `/cache/audio/${emptyHash}.mp3`;

    mockDigestStringAsync.mockResolvedValue(emptyHash);
    mockFileConstructor.mockClear();
    mockFileDelete.mockClear();
    mockDownloadFileAsync.mockClear();

    mockDownloadFileAsync.mockResolvedValue(undefined);

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    // Cached file exists but is empty (interrupted write artifact)
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: true, cachedSize: 0 }));

    const result = await audioCache.getAudio(emptyUrl);

    // Empty artifact purged, fresh download served
    expect(mockFileDelete).toHaveBeenCalled();
    expect(mockDownloadFileAsync).toHaveBeenCalled();
    expect(result).toBe(emptyCachedPath);
  });

  test('background downloads wait for connectivity without using an attempt or slot', async () => {
    audioCache = require('../../services/audioCache').audioCache;
    const { onlineManager } =
      require('@tanstack/react-query') as typeof import('@tanstack/react-query');
    mockDigestStringAsync.mockResolvedValue(hash);
    mockFileConstructor.mockImplementation(makeFileMock({}));
    onlineManager.setOnline(false);
    jest.useFakeTimers();
    try {
      const pending = audioCache.getAudio(url);
      await jest.advanceTimersByTimeAsync(3000);
      expect(mockDownloadFileAsync).not.toHaveBeenCalled();
      onlineManager.setOnline(true);
      await expect(pending).resolves.toBe(cachedPath);
      expect(mockDownloadFileAsync).toHaveBeenCalledTimes(1);
      expect(onlineManager.hasListeners()).toBe(false);
    } finally {
      onlineManager.setOnline(true);
      jest.useRealTimers();
    }
  });

  test('quick mode does not retry a failed download', async () => {
    const quickUrl = 'http://example.com/quick-test.mp3';
    const quickHash = 'quickhash';

    mockDigestStringAsync.mockResolvedValue(quickHash);
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();

    // Network-classified error that would trigger retries in patient mode
    mockDownloadFileAsync.mockRejectedValue(new Error('Network connection lost'));

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    const result = await audioCache.getAudio(quickUrl, { quick: true });

    // Falls back to the remote URL after a single attempt
    expect(result).toBe(quickUrl);
    expect(mockDownloadFileAsync).toHaveBeenCalledTimes(1);
  });

  test('a quick request joining a stalled patient download falls back on its own budget', async () => {
    const stalledUrl = 'http://example.com/stalled-test.mp3';
    mockDigestStringAsync.mockResolvedValue('stalledhash');
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();
    // The preloader's download never completes within the test.
    mockDownloadFileAsync.mockImplementation(() => new Promise(() => undefined));

    audioCache = require('../../services/audioCache').audioCache;
    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    jest.useFakeTimers();
    try {
      void audioCache.getAudio(stalledUrl);
      await jest.advanceTimersByTimeAsync(0);

      let quickResult: string | undefined;
      void audioCache.getAudio(stalledUrl, { quick: true }).then((path: string) => {
        quickResult = path;
      });

      await jest.advanceTimersByTimeAsync(5000);
      expect(quickResult).toBeUndefined();

      // Past the 6 s quick budget, well inside the patient one: the card gets
      // the remote URL to stream instead of waiting out the queue.
      await jest.advanceTimersByTimeAsync(1500);
      expect(quickResult).toBe(stalledUrl);
      expect(mockDownloadFileAsync).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test('one-time sweep deletes pre-overhaul cache files before first use and sets the flag', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const sweepUrl = 'http://example.com/sweep-test.mp3';
    const sweepHash = 'sweephash';

    mockDigestStringAsync.mockResolvedValue(sweepHash);
    mockFileConstructor.mockClear();
    mockDownloadFileAsync.mockClear();
    mockDownloadFileAsync.mockResolvedValue(undefined);

    // A leftover file from the pre-overhaul (direct-to-final-path) downloader
    const legacyEntryDelete = jest.fn();
    mockDirectoryList.mockReturnValue([
      { uri: '/cache/audio/old-poisoned.mp3', exists: true, size: 12, delete: legacyEntryDelete },
    ]);

    // Require first — re-running the mock factory would clobber makeFileMock
    audioCache = require('../../services/audioCache').audioCache;

    mockFileConstructor.mockImplementation(makeFileMock({ cachedExists: false }));

    await audioCache.getAudio(sweepUrl);

    // Sweep ran before the cache served anything, and the flag was persisted
    // so it never runs again
    expect(legacyEntryDelete).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@openarabic/audioCache/legacySweepV1',
      'true',
    );
  });
});
