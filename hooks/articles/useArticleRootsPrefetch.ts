import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { rootEnrichmentQueries } from '@/constants/queries';
import type { ArticleId } from '@/types/branded.types';
import type { ReaderWords } from '@/utils/readerWords';

/**
 * Fetches the roots of a whole text once a word in it has been opened: a reader
 * who looks up one word looks up more, and those cards then open complete.
 *
 * Pass no article until then. Most visits to a text never open a word.
 */
export function useArticleRootsPrefetch(
  articleId: ArticleId | undefined,
  sentenceWords: Pick<ReaderWords, 'rootIds'>,
): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!articleId) return;
    // Fire and forget: a card whose root isn't here yet fetches its own.
    void queryClient
      .query(rootEnrichmentQueries.article(articleId, sentenceWords.rootIds()))
      .catch(() => undefined);
  }, [articleId, sentenceWords, queryClient]);
}
