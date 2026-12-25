import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { rootEnrichmentQueries } from '@/constants/queries';
import type { ArticleId } from '@/types/branded.types';
import type { SentenceWord } from '@/types/vocabulary.types';

/**
 * Fetches the roots of a whole text once a word in it has been opened: a reader
 * who looks up one word looks up more, and those cards then open complete.
 *
 * Pass no article until then. Most visits to a text never open a word.
 */
export function useArticleRootsPrefetch(
  articleId: ArticleId | undefined,
  sentenceWords: ReadonlyMap<number, SentenceWord[]>,
): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!articleId) return;
    const words = [...sentenceWords.values()].flat();
    const rootIds = [...new Set(words.map(word => word.root_id))];
    // Fire and forget: a card whose root isn't here yet fetches its own.
    void queryClient
      .query(rootEnrichmentQueries.article(articleId, rootIds))
      .catch(() => undefined);
  }, [articleId, sentenceWords, queryClient]);
}
