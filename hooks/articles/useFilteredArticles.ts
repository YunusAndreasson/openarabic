import { useMemo } from 'react';

import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import { useHeldProgress } from '@/hooks/explore/useHeldProgress';
import type { Article } from '@/types/articles.types';
import { sortArticlesByProgress } from '@/utils/articleUtils';

/**
 * A list of texts by reading progress, with that progress. The order is the one the list
 * opened with (`arrangedBy`): a text that is read from it keeps its place.
 */
export const useFilteredArticles = (articles: Article[] | null | undefined) => {
  // Handle null/undefined articles gracefully
  const safeArticles = articles || [];

  // Fetch bulk reading progress for all articles (single source of truth)
  const articleIds = useMemo(() => safeArticles.map(article => article.id), [safeArticles]);
  const {
    data: progressMap,
    isLoading: isProgressLoading,
    isPlaceholderData,
  } = useBulkReadingProgress(articleIds);
  const arrangedBy = useHeldProgress(
    progressMap,
    safeArticles.length > 0 && !isPlaceholderData,
    safeArticles.length,
  );

  const filteredAndSortedArticles = useMemo(() => {
    if (!safeArticles.length) return [];
    // Sort: articles with progress first, then no progress, then completed
    return sortArticlesByProgress(safeArticles, arrangedBy);
  }, [safeArticles, arrangedBy]);

  // Return both articles and their progress data (single source of truth)
  return {
    articles: filteredAndSortedArticles,
    progressMap,
    arrangedBy,
    isProgressLoading,
  };
};
