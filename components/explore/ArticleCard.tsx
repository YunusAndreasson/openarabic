import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { buildArticleCardProps } from '@/utils/articleUtils';
import { getArticleRoute } from '@/utils/routeBuilders';
import { getArticleMetadata } from '@/utils/stringUtils';

import { ArticleBookmarkButton } from './ArticleBookmarkButton';
import { CoverCard } from './CoverCard';

const TITLE_LINES = 2;
const SUMMARY_LINES = 2;

interface ArticleCardProps {
  article: Article;
  testID?: string;
}

/**
 * A featured text: the largest cover on Explore, its title, and what it is
 * about. The cover is wide rather than tall so the topics under the rail are
 * already on the first screen.
 */
export function ArticleCard({ article, testID }: ArticleCardProps) {
  const router = useRouter();
  const prefetchArticle = useArticlePrefetch();
  const { title, imageUrl, summary } = buildArticleCardProps(article);

  return (
    <CoverCard
      action={
        <ArticleBookmarkButton overImage article={article} articleId={article.id} title={title} />
      }
      coverStyle={styles.cover}
      imageUrl={imageUrl}
      recyclingKey={`article-${article.id}`}
      testID={testID}
      onPress={() =>
        // Featured texts start from the beginning.
        router.push(getArticleRoute(article.id, { disableAutoScroll: true, source: 'featured' }))
      }
      // Warm the detail cache while the press feedback plays
      onPressIn={() => prefetchArticle(article.id)}
    >
      <ArticleCardText
        title={title}
        summary={summary}
        // Full metadata: Author · Category · Reading time
        metadataText={getArticleMetadata(article)}
      />
    </CoverCard>
  );
}

/** The editorial text, independent of navigation, prefetch and bookmarks. */
export function ArticleCardText({
  title,
  summary,
  metadataText,
}: {
  title: string;
  summary: string;
  metadataText: string;
}) {
  const { wrapArticleText } = useTextLayout();

  return (
    <View style={styles.text}>
      {/* The section title's size in the lighter weight: over every other title on
          the screen, and still under the heading it belongs to. */}
      <ThemedText
        type="sectionTitle"
        weight="semibold"
        numberOfLines={wrapArticleText ? undefined : TITLE_LINES}
      >
        {title}
      </ThemedText>
      <ThemedText type="caption" numberOfLines={wrapArticleText ? undefined : 1}>
        {metadataText}
      </ThemedText>
      <ThemedText
        type="summary"
        style={styles.summary}
        numberOfLines={wrapArticleText ? undefined : SUMMARY_LINES}
      >
        {summary}
      </ThemedText>
    </View>
  );
}

export const FEATURED_COVER_ASPECT = 16 / 9;

const styles = StyleSheet.create({
  cover: {
    aspectRatio: FEATURED_COVER_ASPECT,
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
  },
  text: {
    gap: LAYOUT.SPACING.HALF_TINY,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  summary: { marginTop: LAYOUT.SPACING.TINY },
});
