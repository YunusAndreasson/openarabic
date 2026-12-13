import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { APP_SESSION_ID, featuredQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useFSRSData } from '@/components/providers/FSRSDataProvider';
import { useArticlesByDueWords } from '@/hooks/articles/useArticlesByDueWords';
import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import { useAuth } from '@/hooks/auth/useAuth';
import type { Article } from '@/types/articles.types';
import {
  filterArticlesContainingRoots,
  getBeginnerArticles,
  getRandomItems,
} from '@/utils/articleUtils';
import { getArticleProgressPercentage } from '@/utils/progressUtils';
import { isHardWord } from '@/utils/wordClassification';

interface MultipleFeaturedArticlesResult {
  articles: Article[];
  reason: string;
  type: 'due-words' | 'difficult-words' | 'beginner' | 'random';
  dueWordRootIds: Set<number>;
}

interface CachedMultipleSelection {
  articles: Article[];
  refreshKey: number;
  scope: string;
  sessionId: number;
}

// Number of articles to return in the featured carousel
export const MAX_FEATURED_ARTICLES = 10;

/**
 * Generic hook for multiple featured articles selection
 * @param articlesData - The articles to select from (can be all articles or filtered subset)
 * @param refreshKey - Key to trigger new selections
 * @param scope - Scope identifier for caching ('global', 'category-{id}', etc.)
 */
export function useMultipleFeaturedArticles(
  articlesData: Article[],
  refreshKey: number,
  scope: string = 'global',
): MultipleFeaturedArticlesResult {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const currentSessionId = APP_SESSION_ID;

  // A background preload may finish after the reader sees the rail. Only use
  // a pick that was already available when this screen opened.
  const [initialPick] = useState(() => ({
    scope,
    userId: user?.id,
    data: queryClient.getQueryData(featuredQueries.selection(scope, 0).queryKey),
  }));

  // Use due words hook for Strategy 1
  const {
    articles: rankedArticles,
    roots,
    dueWordRootIds,
    isLoading: isDueWordsLoading,
  } = useArticlesByDueWords(user?.id, articlesData, articlesData.length);

  // Use already-loaded FSRS data for difficult words (Strategy 2) - no separate API call needed
  const { studyWords = [], isLoading: isFSRSLoading } = useFSRSData();

  // Compute hard word root IDs inline using simplified isHardWord logic
  const difficultWordRootIds = useMemo(() => {
    const hardWords = studyWords.filter(isHardWord);
    return new Set(hardWords.map(w => w.root_id));
  }, [studyWords]);

  const hasDifficultWordArticles = difficultWordRootIds.size >= 3;
  const hasAnyStudyWords = studyWords.length > 0;

  // Get reading progress for all articles to filter for unread/low-progress
  const articleIds = useMemo(() => articlesData.map(a => a.id), [articlesData]);
  const { data: progressMap, isLoading: isLoadingProgress } = useBulkReadingProgress(articleIds);

  // Track combined loading state for all queries
  const allQueriesReady = !isDueWordsLoading && !isFSRSLoading && !isLoadingProgress;

  // Filter articles to show only unread articles (0% progress) in featured section
  // This ensures featured articles are always fresh content the user hasn't started
  const unreadArticles = useMemo(() => {
    if (!progressMap || progressMap.size === 0) return articlesData;

    // No progress row and a row at 0% are both unread.
    return articlesData.filter(
      article => getArticleProgressPercentage(progressMap, article.id) === 0,
    );
  }, [articlesData, progressMap]);

  // Cache the initial selection to prevent flashing
  const initialSelectionRef = useRef<CachedMultipleSelection | null>(null);

  // Frozen selection to prevent flickering during refresh
  const frozenSelectionRef = useRef<MultipleFeaturedArticlesResult | null>(null);

  const hasArticles = articlesData.length > 0;

  // Convert Sets to stable array representations for dependencies
  const stableDueWordRootIds = useMemo(
    () => Array.from(dueWordRootIds).sort((a, b) => a - b),
    [dueWordRootIds],
  );
  const stableDifficultWordRootIds = useMemo(
    () => Array.from(difficultWordRootIds).sort((a, b) => a - b),
    [difficultWordRootIds],
  );

  // Create stable Set from stable array to prevent infinite loops
  // This ensures the Set reference only changes when the actual word IDs change
  const stableDueWordSet = useMemo(() => new Set(stableDueWordRootIds), [stableDueWordRootIds]);

  const stableDifficultWordSet = useMemo(
    () => new Set(stableDifficultWordRootIds),
    [stableDifficultWordRootIds],
  );

  // State to store the computed selection (only for refreshes)
  const [selectedArticles, setSelectedArticles] = useState<MultipleFeaturedArticlesResult>(() => {
    // Explore seeds its own visible cards after excluding the lead rail.
    if (scope !== 'global' && articlesData.length > 0 && refreshKey === 0) {
      const immediateArticles = articlesData.slice(0, MAX_FEATURED_ARTICLES);
      return {
        articles: immediateArticles,
        reason: STRINGS.RECOMMENDED,
        type: 'random' as const,
        dueWordRootIds: new Set<number>(),
      };
    }

    // Show loading only if no data at all
    return {
      articles: [],
      reason: STRINGS.LOADING_ARTICLES,
      type: 'random',
      dueWordRootIds: new Set<number>(),
    };
  });

  // Track if we've already initialized to prevent infinite loops
  const hasInitializedRef = useRef(false);

  // Track when refresh is in progress
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastRefreshKeyRef = useRef(refreshKey);

  // Memoize the selection logic to prevent infinite re-renders
  const selectionLogic = useCallback(() => {
    // The fallback every strategy lands on when it has nothing more specific.
    const randomSelection = (): MultipleFeaturedArticlesResult => ({
      articles: getRandomItems(unreadArticles, MAX_FEATURED_ARTICLES),
      reason: STRINGS.RECOMMENDED,
      type: 'random',
      dueWordRootIds: stableDueWordSet,
    });

    // Determine the selection strategy and compute the result once
    let result: MultipleFeaturedArticlesResult;

    if (!hasArticles) {
      result = {
        articles: [],
        reason: STRINGS.LOADING_ARTICLES,
        type: 'random',
        dueWordRootIds: new Set<number>(),
      };
    } else if (refreshKey === 0) {
      // For initial load (refreshKey === 0), use intelligent selection
      if (
        initialSelectionRef.current?.refreshKey !== 0 ||
        initialSelectionRef.current.scope !== scope ||
        initialSelectionRef.current.sessionId !== currentSessionId
      ) {
        // First time or scope change - perform intelligent selection
        let intelligentSelection: MultipleFeaturedArticlesResult;

        // Strategy 1: If user has due words and enough articles with those words
        if (user?.id && rankedArticles.length > 0 && stableDueWordSet.size > 0) {
          const unreadIds = new Set(unreadArticles.map(article => article.id));
          const dueWordArticles = rankedArticles.filter(article => unreadIds.has(article.id));
          intelligentSelection =
            dueWordArticles.length > 0
              ? {
                  articles: getRandomItems(dueWordArticles, MAX_FEATURED_ARTICLES),
                  reason: STRINGS.SELECTED_TO_HELP_PRACTICE_DUE,
                  type: 'due-words',
                  dueWordRootIds: stableDueWordSet,
                }
              : randomSelection();
        }
        // Strategy 2: If user has difficult words and study progress
        else if (
          user?.id &&
          hasDifficultWordArticles &&
          stableDifficultWordSet.size > 0 &&
          hasAnyStudyWords
        ) {
          const difficultWordArticles = filterArticlesContainingRoots(
            unreadArticles,
            stableDifficultWordSet,
            roots,
          );
          intelligentSelection =
            difficultWordArticles.length > 0
              ? {
                  articles: getRandomItems(difficultWordArticles, MAX_FEATURED_ARTICLES),
                  reason: STRINGS.CHOSEN_TO_REINFORCE_CHALLENGING,
                  type: 'difficult-words',
                  dueWordRootIds: stableDueWordSet,
                }
              : randomSelection();
        }
        // Strategy 3: If new user, show beginner-friendly articles
        else if (!user?.id || !hasAnyStudyWords) {
          const beginnerArticles = getBeginnerArticles(unreadArticles);
          intelligentSelection =
            beginnerArticles.length > 0
              ? {
                  articles: getRandomItems(beginnerArticles, MAX_FEATURED_ARTICLES),
                  reason: STRINGS.RECOMMENDED,
                  type: 'beginner',
                  dueWordRootIds: stableDueWordSet,
                }
              : randomSelection();
        }
        // Strategy 4: Fallback to random selection
        else {
          intelligentSelection = randomSelection();
        }

        // Cache the intelligent selection (including session ID for fresh selection on app relaunch)
        initialSelectionRef.current = {
          articles: intelligentSelection.articles,
          refreshKey: 0,
          scope,
          sessionId: currentSessionId,
        };

        result = intelligentSelection;
      } else {
        // Return cached selection for consistent display
        result = {
          articles: initialSelectionRef.current.articles,
          reason: STRINGS.SELECTED_TO_HELP_PRACTICE_DUE, // Default reason for cached
          type: 'due-words', // Default type for cached
          dueWordRootIds: stableDueWordSet,
        };
      }
    } else {
      // For refreshes, always perform new selection for variety from unread/low-progress articles
      result = randomSelection();
    }

    // Set the result only once per execution
    setSelectedArticles(result);
    return result;
  }, [
    hasArticles,
    refreshKey,
    scope,
    user?.id,
    rankedArticles,
    roots,
    stableDueWordRootIds, // Use stable array instead of Set
    hasDifficultWordArticles,
    stableDifficultWordRootIds, // Use stable array instead of Set
    hasAnyStudyWords,
    unreadArticles, // Use filtered articles instead of all articlesData
    // REMOVED: dueWordRootIds - Already tracked via stableDueWordRootIds
    // Including the Set directly caused infinite loops because Sets get new references
  ]);

  // Detect when refresh starts and freeze current selection
  useEffect(() => {
    if (refreshKey !== lastRefreshKeyRef.current && refreshKey > 0) {
      // Store current selection before refresh
      if (selectedArticles.articles.length > 0) {
        frozenSelectionRef.current = selectedArticles;
      }
      setIsRefreshing(true);
      lastRefreshKeyRef.current = refreshKey;
    }
  }, [refreshKey, selectedArticles]);

  // Run selection once when all queries are ready (initial load or after refresh).
  // Selection logic depends on async query readiness, so the result must be committed via setState
  // once data is ready; cannot be derived from props alone.
  useEffect(() => {
    // For initial load (refreshKey === 0)
    if (refreshKey === 0 && !hasInitializedRef.current) {
      if (hasArticles && allQueriesReady) {
        hasInitializedRef.current = true;
        const result = selectionLogic();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedArticles(result);
      }
      return;
    }

    // For refresh (refreshKey > 0), wait until all queries ready
    if (refreshKey > 0 && isRefreshing && allQueriesReady) {
      if (hasArticles) {
        const result = selectionLogic();
        setSelectedArticles(result);
        setIsRefreshing(false);
        // Clear frozen selection after successful update
        frozenSelectionRef.current = null;
      }
    }
  }, [refreshKey, hasArticles, allQueriesReady, isRefreshing, selectionLogic]);

  if (
    refreshKey === 0 &&
    initialPick.scope === scope &&
    initialPick.userId === user?.id &&
    initialPick.data &&
    selectedArticles.type === 'random'
  ) {
    return { ...selectedArticles, articles: initialPick.data.articles };
  }

  // During refresh, return frozen selection to prevent flickering.
  // Reading frozenSelectionRef during render is intentional: the ref is an imperatively-set snapshot
  // that we want to use as the UI value while refresh is in flight; lifting to state would defeat the
  // anti-flicker purpose (re-renders would happen on freeze/unfreeze).
  // eslint-disable-next-line react-hooks/refs
  if (isRefreshing && frozenSelectionRef.current) {
    // eslint-disable-next-line react-hooks/refs
    return frozenSelectionRef.current;
  }

  return selectedArticles;
}
