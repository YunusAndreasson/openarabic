import { useRouter } from 'expo-router';

import { useBulkReadingProgress } from '@/hooks/articles/useReadingProgress';
import type { Article } from '@/types/articles.types';
import { pickStarterArticle } from '@/utils/articleUtils';
import { getArticleRoute, type ArticleOpenSource } from '@/utils/routeBuilders';

/**
 * Open the text a first-run learner should read first — on the first launch, and
 * from the Get started checklist's reading rows.
 *
 * Both wrote this by hand: read the catalogue's progress, pick with
 * `pickStarterArticle` (the easiest unread text, falling back to the least
 * read), push it from its first sentence. Nothing happens on an empty catalogue.
 *
 * @param source - Which of the two it is, for Article Viewed
 * @returns the handler to call; it reads progress at call time
 */
export function useOpenStarterArticle(
  articles: Article[],
  source: Extract<ArticleOpenSource, 'first_run' | 'checklist'>,
): () => void {
  const router = useRouter();
  const { data: progressMap } = useBulkReadingProgress(articles.map(article => article.id));

  return () => {
    const starter = pickStarterArticle(articles, progressMap);
    if (starter) {
      router.push(getArticleRoute(starter.id, { disableAutoScroll: true, source }));
    }
  };
}
