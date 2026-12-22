import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import { View } from 'react-native';

// These rows are the reader's list footer, inside its tap detector, where a
// react-native Pressable takes no taps at all — see ReaderPressable.
import { ReaderPressable } from '@/components/article/ReaderPressable';
import { SectionLabel } from '@/components/common';
import { ArticleRow } from '@/components/explore/ArticleRow';
import { STRINGS } from '@/constants/strings';
import type { Article } from '@/types/articles.types';
import { getArticleRoute } from '@/utils/routeBuilders';
import { getArticleProgressPercentage, type ReadingProgressLookup } from '@/utils/progressUtils';
import { fillTemplate } from '@/utils/fillTemplate';
import {
  getArticleMetadataWithoutAuthor,
  getArticleMetadataWithoutCategory,
  getAuthorDisplayName,
  getCategoryDisplayName,
} from '@/utils/stringUtils';

interface RelatedArticlesByFilterProps {
  /** Which list this is — it decides the heading, and what the subtitles leave out */
  filterType: 'author' | 'category';
  /** The author or category name the heading names */
  filterName: string;
  /** Chosen by `useRelatedArticles` */
  articles: Article[];
  progressMap: ReadingProgressLookup;
}

/**
 * The subtitle under a related card, minus whatever the heading already says.
 * Every card used to carry "Author · Category · N min", so under "More from
 * Ibn Kathīr" each one repeated "Ibn Kathīr", and under "More in Tafsīr" each
 * one repeated "Tafsīr".
 */
const getSubtitle = (article: Article, filterType: 'author' | 'category') =>
  filterType === 'author'
    ? getArticleMetadataWithoutAuthor(article)
    : getArticleMetadataWithoutCategory(article);

/**
 * One "More from …" list at the foot of the reader: a heading and its rows.
 * Which texts, and in which list, is `useRelatedArticles`' decision.
 */
export const RelatedArticlesByFilter = memo<RelatedArticlesByFilterProps>(
  ({ filterType, filterName, articles, progressMap }) => {
    const router = useRouter();

    // Push the next article, exactly like every other article link in the app.
    //
    // This used to call router.back() and then push 100ms later, on the premise
    // that the reader is a modal that has to be dismissed first. It is not —
    // article/[id] is a plain pushed screen (app/_layout.tsx), so that popped
    // the reader back to Explore and then raced a push into the middle of the
    // pop animation, with an uncancelled timer left to fire after unmount.
    const handleArticlePress = useCallback(
      (article: Article) => {
        router.push(getArticleRoute(article.id, { source: 'related' }));
      },
      [router],
    );

    // Memoize the article rows to prevent unnecessary re-renders
    const articleRows = useMemo(() => {
      return articles.map(article => (
        <ArticleRow
          key={article.id}
          article={article}
          secondaryText={getSubtitle(article, filterType)}
          progressPercentage={getArticleProgressPercentage(progressMap, article.id)}
          onPress={handleArticlePress}
          PressableComponent={ReaderPressable}
        />
      ));
    }, [articles, progressMap, filterType, handleArticlePress]);

    // Format section title based on filter type
    // Capitalize category name for consistency with rest of app
    // Must be called before early return to satisfy React Hooks rules
    const sectionTitle = useMemo(() => {
      if (filterType === 'author') {
        return fillTemplate(STRINGS.MORE_FROM_AUTHOR, {
          author: getAuthorDisplayName(filterName),
        });
      }
      return fillTemplate(STRINGS.MORE_FROM_CATEGORY, {
        category: getCategoryDisplayName(filterName),
      });
    }, [filterType, filterName]);

    // Early return if no articles to show
    if (articles.length === 0) {
      return null;
    }

    return (
      <View>
        <SectionLabel density="compact" title={sectionTitle} />
        {articleRows}
      </View>
    );
  },
);

RelatedArticlesByFilter.displayName = 'RelatedArticlesByFilter';
