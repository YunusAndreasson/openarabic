/**
 * Query Persistence Tests
 *
 * Tests React Query persistence configuration and shouldDehydrateQuery logic.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - these are synchronous tests
 * - Note: jest.mocked() not needed - inline mock pattern used
 */

import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { MutationObserver, QueryClient, dehydrate } from '@tanstack/react-query';
import {
  invalidateQueryPersistence,
  PERSISTENCE_OPTIONS,
  queryPersister,
} from '@/utils/queryPersistence';

// Capture options passed into the persister factory. queryPersistence.ts
// creates two persisters on the same storage key — the throttled
// `queryPersister` (exported) and an internal unthrottled one used only by
// `flushPersistedQueryCache` — so every call is captured and tests select
// the one they care about rather than assuming there is only one.
const captured: { allOptions: any[] } = { allOptions: [] };

// Mock the persister factory to capture configuration
jest.mock('@tanstack/query-async-storage-persister', () => ({
  __esModule: true,
  createAsyncStoragePersister: (opts: any) => {
    captured.allOptions.push(opts);
    return {
      persistClient: jest.fn(),
      restoreClient: jest.fn(),
      removeClient: jest.fn(),
    };
  },
}));

// Helper to create mock Query objects for testing
const createMockQuery = (queryKey: any[]): any => ({
  queryKey,
  queryHash: JSON.stringify(queryKey),
  state: { data: {}, error: null, status: 'success' },
});

describe('Query Persistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('queryPersister', () => {
    test('an in-flight idempotent write is persisted as resumable even during retry backoff', async () => {
      const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
      const { promise, resolve } = Promise.withResolvers<void>();
      const observer = new MutationObserver(client, {
        mutationKey: ['reading-progress', 'update'],
        meta: { persistPending: true },
        mutationFn: () => promise,
      });
      const writing = observer.mutate();
      try {
        const clientState = dehydrate(client, PERSISTENCE_OPTIONS.dehydrateOptions);
        for (const options of captured.allOptions) {
          const saved = JSON.parse(options.serialize({ timestamp: 1, buster: 'v2', clientState }));
          expect(saved.clientState.mutations[0]?.state.isPaused).toBe(true);
        }
        expect(client.getMutationCache().getAll()[0]?.state.isPaused).toBe(false);
      } finally {
        resolve();
        await writing;
        client.clear();
      }
    });

    test('a waiting write is kept without the lists it was made from', () => {
      const state = {
        status: 'pending',
        isPaused: true,
        variables: { rootId: 7, intent: 'add' },
        context: { previousStudyWords: [{ root_id: 1 }] },
      };
      const clientState = {
        queries: [],
        mutations: [{ meta: { persistPending: 'withIntent' }, state }],
      };
      for (const options of captured.allOptions) {
        const saved = JSON.parse(options.serialize({ timestamp: 1, buster: 'v2', clientState }));
        expect(saved.clientState.mutations[0].state).toEqual({
          status: 'pending',
          isPaused: true,
          failureReason: null,
          variables: { rootId: 7, intent: 'add' },
        });
      }
    });

    test('a word write in flight is persisted only when it says which way it goes', () => {
      const { shouldDehydrateMutation } = PERSISTENCE_OPTIONS.dehydrateOptions;
      const inFlight = (variables: object) =>
        shouldDehydrateMutation({
          meta: { persistPending: 'withIntent' },
          state: { status: 'pending', isPaused: false, variables },
        } as unknown as Parameters<typeof shouldDehydrateMutation>[0]);

      expect(inFlight({ rootId: 7, intent: 'add' })).toBe(true);
      expect(inFlight({ rootId: 7, readerIntent: 'save-1' })).toBe(true);
      expect(inFlight({ rootId: 7 })).toBe(false);
    });

    test('should expose public API and be configured with correct options', () => {
      // Public API shape
      expect(typeof (queryPersister as any).persistClient).toBe('function');
      expect(typeof (queryPersister as any).restoreClient).toBe('function');
      expect(typeof (queryPersister as any).removeClient).toBe('function');

      // Captured config from factory — the throttled persister backing the
      // exported `queryPersister`, not the internal unthrottled one.
      const throttledOptions = captured.allOptions.find(opts => opts.throttleTime === 1000);
      expect(throttledOptions).toBeDefined();
      expect(throttledOptions.key).toBe('REACT_QUERY_OFFLINE_CACHE_V2');
      expect(typeof throttledOptions.storage.getItem).toBe('function');
      expect(typeof throttledOptions.serialize).toBe('function');
      expect(typeof throttledOptions.deserialize).toBe('function');
    });
  });

  describe('PERSISTENCE_OPTIONS', () => {
    test('should have correct configuration', () => {
      expect(PERSISTENCE_OPTIONS.persister).toBe(queryPersister);
      expect(PERSISTENCE_OPTIONS.maxAge).toBe(1000 * 60 * 60 * 24 * 7); // 7 days
      expect(PERSISTENCE_OPTIONS.buster).toBe('v2');
      expect(PERSISTENCE_OPTIONS.dehydrateOptions).toBeDefined();
      expect(PERSISTENCE_OPTIONS.dehydrateOptions.shouldDehydrateQuery).toBeDefined();
    });
  });

  describe('shouldDehydrateQuery', () => {
    const shouldDehydrateQuery = PERSISTENCE_OPTIONS.dehydrateOptions.shouldDehydrateQuery;

    describe('static data keys', () => {
      test('should persist authors query', () => {
        const query = createMockQuery(['authors']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeTruthy();
      });

      test('should NOT persist articles query (too large for Android CursorWindow)', () => {
        const query = createMockQuery(['articles']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('filtered article keys', () => {
      test('should NOT persist filtered-articles query (too large for Android CursorWindow)', () => {
        const query = createMockQuery(['filtered-articles', { category: 1 }]);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('user data keys', () => {
      test('should NOT persist readingList query (user-specific & auth-dependent)', () => {
        const query = createMockQuery(['readingList', 'user-123']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('reading progress keys', () => {
      test('should NOT persist reading-progress-bulk query (excluded to prevent HMR hydration errors)', () => {
        const query = createMockQuery(['reading-progress-bulk', 'user-123']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('vocabulary keys', () => {
      // Every real fsrs-words key carries the user id; the branch that would
      // have persisted one without it matched no key and is gone.
      test('should NOT persist an fsrs-words query even without a userId', () => {
        const query = createMockQuery(['fsrs-words']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist fsrs-words query with userId (user-specific)', () => {
        const query = createMockQuery(['fsrs-words', 'f6020b4d-9c1d-4002-afd6-33eee6ce4c25']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist fsrs-words query with "due" pattern', () => {
        const query = createMockQuery(['fsrs-words', 'user-123', 'due']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist fsrs-words query with "cooldown" pattern', () => {
        const query = createMockQuery(['fsrs-words', 'user-123', 'all', 'cooldown', 1]);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist fsrs-words stats query with userId', () => {
        const query = createMockQuery([
          'fsrs-words',
          'f6020b4d-9c1d-4002-afd6-33eee6ce4c25',
          'stats',
        ]);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('excluded keys', () => {
      test('should NOT persist the reading list, even if it were listed to persist', () => {
        const query = createMockQuery(['readingList', 'user-123']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist enhancedAudioTracks query', () => {
        const query = createMockQuery(['enhancedAudioTracks', 1]);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('excluded patterns', () => {
      test('should NOT persist queries with "due" pattern in any position', () => {
        const query = createMockQuery(['some-key', 'due', 'user-123']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist queries with "cooldown" pattern in any position', () => {
        const query = createMockQuery(['some-key', 'user-123', 'cooldown', 2]);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('query status checks', () => {
      test('should NOT persist queries without success status', () => {
        const query = {
          queryKey: ['authors'],
          queryHash: JSON.stringify(['authors']),
          state: { data: {}, error: null, status: 'loading' },
        };
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist queries with error status', () => {
        const query = {
          queryKey: ['authors'],
          queryHash: JSON.stringify(['authors']),
          state: { data: null, error: new Error('test'), status: 'error' },
        };
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist queries with pending status', () => {
        const query = {
          queryKey: ['authors'],
          queryHash: JSON.stringify(['authors']),
          state: { data: undefined, error: null, status: 'pending' },
        };
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });

    describe('default behavior', () => {
      test('should NOT persist unknown query keys by default', () => {
        const query = createMockQuery(['unknown-key']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });

      test('should NOT persist arbitrary nested keys', () => {
        const query = createMockQuery(['some', 'random', 'query']);
        expect(
          shouldDehydrateQuery(query as unknown as Parameters<typeof shouldDehydrateQuery>[0]),
        ).toBeFalsy();
      });
    });
  });
});

test('a delayed write from either persister cannot restore private mutations after account cleanup', async () => {
  const previous = captured.allOptions.slice(-2);
  invalidateQueryPersistence();
  for (const { storage, key } of previous) await storage.setItem(key, 'old account mutation');
  expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(expect.any(String), 'old account mutation');
  const next = captured.allOptions.at(-1);
  await next.storage.setItem(next.key, 'new account mutation');
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(next.key, 'new account mutation');
});
