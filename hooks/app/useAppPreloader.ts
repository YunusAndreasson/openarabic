import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import { CancelledError, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { DEFAULT_SESSION_COOLDOWN_HOURS } from '@/constants/fsrs';
import {
  articleQueries,
  fsrsQueries,
  PRACTICE_DUE_WORDS_LIMIT,
  readingProgressQueries,
} from '@/constants/queries';
import { scopedKey, STORAGE_KEYS } from '@/constants/storageKeys';
import { useAuth } from '@/hooks/auth/useAuth';
import { breadcrumb, handleError } from '@/utils/errorHandling';
import { runWhenIdle } from '@/utils/runWhenIdle';
import { prefetchArticleImages } from '@/utils/prefetchArticleImages';

// Background cache warming gets one attempt even when offline. A paused
// retry could otherwise keep the preload lock held until reconnection.
const PRELOAD_OPTIONS = { networkMode: 'offlineFirst', retry: false } as const;

/** Rows of the Playlist tab in sight when it opens. */
const PLAYLIST_FIRST_SCREEN = 10;

/**
 * A first review left unfinished before it was removed. Its word was saved to
 * the account before the review began, so nothing here is worth reading.
 */
async function dropFirstReview(userId: string): Promise<void> {
  try {
    await AsyncStorage.multiRemove(
      [STORAGE_KEYS.FIRST_REVIEWS, STORAGE_KEYS.REVIEW_REMINDER_DETAIL].map(key =>
        scopedKey(key, userId),
      ),
    );
  } catch {
    // The next launch tries again.
  }
}

interface AppPreloaderResult {
  isLoaded: boolean;
  preloadAppData: () => Promise<void>;
  prefetchVocabularyData: () => Promise<boolean>;
}

/**
 * Hook to preload app data during initialization with progressive loading
 */
export const useAppPreloader = (): AppPreloaderResult => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [isLoaded, setIsLoaded] = useState(false);
  const preloadLockRef = useRef(false);

  // Progressive loading: Load critical data first, then user-specific data
  const preloadCriticalData = useCallback(async () => {
    // Lock is handled by preloadAppData, no need to check here

    try {
      if (user?.id) void dropFirstReview(user.id);

      // Load the catalog first.
      // `query()` with `staleTime: 'static'` serves an entry that already has
      // data and fetches one that does not — what the deprecated
      // ensureQueryData did.
      const articlesPromise = queryClient.query({
        ...articleQueries.all(),
        ...PRELOAD_OPTIONS,
        staleTime: 'static',
      });

      // Fetch progress alongside articles. A failed progress request must
      // leave the rest of the background preload free to finish.
      const readingProgressPromise = user?.id
        ? queryClient
            .query({
              ...readingProgressQueries.bulk(user.id),
              staleTime: 0, // CRITICAL: Always fetch fresh data on app startup to prevent stale cache from blocking updates
              ...PRELOAD_OPTIONS,
            })
            .catch(() => undefined)
        : Promise.resolve();

      // Start word queries alongside the catalog and progress. The bare due
      // entry (no cooldown, no limit) is what useSentenceSelectedRoots,
      // useArticlesByDueWords and the due-backlog gate read; fsrsQueries.all
      // feeds both word lists and the new-learner check. Fetch the cooldown
      // variant only when the recommendation hook has no due words.
      const userWordsReady = user?.id
        ? Promise.all([
            queryClient.query({
              ...fsrsQueries.due(user.id),
              ...PRELOAD_OPTIONS,
              staleTime: 'static',
            }),
            queryClient.query({
              ...fsrsQueries.all(user.id),
              ...PRELOAD_OPTIONS,
              staleTime: 'static',
            }),
          ])
        : null;
      // Awaited below; a handler now keeps an early failure from surfacing as an
      // unhandled rejection before that await is reached.
      userWordsReady?.catch(() => undefined);

      // Wait for BOTH articles AND reading progress to complete
      await Promise.all([articlesPromise, readingProgressPromise]);

      // Prefetch bookmark images for instant loading when user opens bookmarks:
      // the first screen of them, not a whole library's worth on every launch.
      // Read through the reading-list query (`query()` + `staleTime: 'static'`
      // reuses its cache entry) rather than a request of its own.
      if (user?.id) {
        runWhenIdle(() => {
          void (async () => {
            try {
              const readingList = await queryClient.query({
                ...readingProgressQueries.readingList(user.id),
                staleTime: 'static',
              });
              await prefetchArticleImages(
                readingList.slice(0, PLAYLIST_FIRST_SCREEN).map(item => item.articles.image_url),
              );
            } catch {
              // Ignore bookmark prefetch errors
            }
          })();
        });
      }

      // The user's FSRS data, started above alongside the critical queries.
      if (userWordsReady) {
        try {
          await userWordsReady;
        } catch {
          // Each query reports its own failure
        }
      }

      // Load user-specific background data asynchronously
      if (user?.id) {
        // Use setTimeout to defer background loading slightly, allowing UI to become responsive first
        setTimeout(() => {
          const backgroundPromises = [
            queryClient.query({ ...articleQueries.authors(), staleTime: 'static' }),
            queryClient.query({
              ...readingProgressQueries.readingList(user.id),
              staleTime: 'static',
            }),
          ];

          // Don't await - let these load in background
          Promise.allSettled(backgroundPromises).catch((error: unknown) => {
            Sentry.captureException(error, { tags: { location: 'preloader:background' } });
          });
        }, 500); // Delay background loading by 500ms to prioritize initial UI responsiveness
      }

      setIsLoaded(true);

      breadcrumb('preloader', 'App preload complete');
    } catch (error) {
      // A screen that leaves while it shares one of these fetches cancels it
      // (OPENARABIC-TZ). The next screen to need the data fetches it again.
      if (!(error instanceof CancelledError)) {
        Sentry.captureException(error, {
          tags: { location: 'preloader' },
          extra: { userId: user?.id },
        });
      }

      setIsLoaded(true);
    }
  }, [queryClient, user]);

  const preloadAppData = useCallback(async () => {
    if (!user?.id || preloadLockRef.current) {
      return;
    }

    preloadLockRef.current = true;

    try {
      await preloadCriticalData();
    } finally {
      preloadLockRef.current = false;
    }
  }, [preloadCriticalData, user?.id]);

  const prefetchVocabularyData = useCallback(async () => {
    if (!user?.id) return false;

    try {
      // Warm EXACTLY the queryOptions the practice home screen consumes via
      // useFSRSQueries (fsrsQueries.all + the cooldown/limit-keyed due entry) —
      // any other shape would fill a cache entry nobody reads.
      await Promise.allSettled([
        queryClient.query(fsrsQueries.all(user.id)),
        queryClient.query(
          fsrsQueries.due(user.id, DEFAULT_SESSION_COOLDOWN_HOURS, PRACTICE_DUE_WORDS_LIMIT),
        ),
      ]);
      return true;
    } catch (error) {
      void handleError(error, { showToast: false });
      return false;
    }
  }, [queryClient, user]);

  return {
    isLoaded,
    preloadAppData,
    prefetchVocabularyData,
  };
};
