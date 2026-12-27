import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { articleQueries } from '@/constants/queries';
import type { ArticleId } from '@/types/branded.types';

/**
 * Fire-and-forget prefetch of an article's detail query, meant for `onPressIn`
 * on article cards: the press-feedback window hides the fetch so the reader
 * screen mounts against a warm cache. No-op when the detail is already cached
 * (Infinity staleTime).
 */
export function useArticlePrefetch(): (articleId: ArticleId) => void {
  const queryClient = useQueryClient();

  return useCallback(
    (articleId: ArticleId) => {
      // query() rejects where prefetchQuery swallowed — keep this fire-and-forget.
      void queryClient.query(articleQueries.detail(articleId)).catch(() => undefined);
    },
    [queryClient],
  );
}

/**
 * Fetches the text most likely to be opened next while the page is only being
 * looked at. A tap leaves half a second before the words are due, which a slow
 * connection does not make. One text per caller: the rest wait for a press.
 */
export function useArticleReady(articleId: ArticleId | undefined): void {
  const prefetchArticle = useArticlePrefetch();

  useEffect(() => {
    if (articleId !== undefined) prefetchArticle(articleId);
  }, [articleId, prefetchArticle]);
}
