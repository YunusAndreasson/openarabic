import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { ArticleBookmarkButton } from './ArticleBookmarkButton';
import { EnhancedImage } from '@/components/ui';
import { BaseCard } from '@/components/common';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { GOLDEN_RATIO, LAYOUT, LINE_HEIGHT_MULTIPLIERS, TEXT_STYLES } from '@/constants/layout';
import { getArticleRoute } from '@/utils/routeBuilders';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import type { Article } from '@/types/articles.types';
import type { BaseCardProps } from '@/types/ui/card.types';
import { getArticleMetadata } from '@/utils/stringUtils';

type ArticleCardProps = Omit<
  BaseCardProps,
  'bordered' | 'contentStyle' | 'disabled' | 'onPress' | 'surface'
> & {
  title: string;
  imageUrl: string;
  summary: string;
  article: Article;
  isFeaturedArticle?: boolean;
  bookmarkable?: boolean;
};

const TITLE_LINES = 2;
const SUMMARY_LINES = 4;
const scale = LAYOUT.TYPOGRAPHY.SCALE;

// The rail stretches to its tallest card. Reserve the capped text block from
// the first paint, even if a longer headline is still being recommended.
export function featuredCardHeight(width: number, crowded: boolean, fontScale: number): number {
  const titleLine = crowded
    ? scale.LARGE * TEXT_STYLES.CARD_TITLE.lineHeightMultiplier
    : scale.XXLARGE * TEXT_STYLES.SECTION_HEADER.lineHeightMultiplier;
  const lines =
    TITLE_LINES * Math.ceil(titleLine * fontScale) +
    Math.ceil(scale.SMALL * LINE_HEIGHT_MULTIPLIERS.NORMAL * fontScale) +
    SUMMARY_LINES * Math.ceil(scale.SUMMARY * LINE_HEIGHT_MULTIPLIERS.RELAXED * fontScale);
  return (
    Math.ceil(width / GOLDEN_RATIO) +
    lines +
    2 * LAYOUT.CARD.PADDING.COMFORTABLE +
    3 * LAYOUT.SPACING.TINY
  );
}

const styles = StyleSheet.create({
  railFill: { flexGrow: 1 },
  bookmark: {
    position: 'absolute',
    top: LAYOUT.SPACING.SMALL,
    end: LAYOUT.SPACING.SMALL,
  },
  contentContainer: {
    padding: LAYOUT.CARD.PADDING.COMFORTABLE,
    gap: LAYOUT.SPACING.TINY,
  },
  image: {
    // Shorter headlines give the cover more room in an equal-height rail.
    aspectRatio: GOLDEN_RATIO,
    flexGrow: 1,
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
    width: '100%',
  },
  summary: { marginTop: LAYOUT.SPACING.TINY },
});

/** Article card component optimized for list rendering */
export function ArticleCard({
  title,
  imageUrl,
  summary,
  style,
  testID,
  article,
  isFeaturedArticle = false,
  bookmarkable = false,
  // The hero article card is the one surface on Explore meant to sit above the
  // feed rather than in it. It used to get this by riding BaseCard's old
  // default, which every other call site overrode back down — so it was never a
  // decision. The horizontal slider steps it back down to `hairline`, which it
  // used to do by spreading a raw elevation token into `style`.
  elevation = 'floating',
}: ArticleCardProps) {
  const router = useRouter();
  const prefetchArticle = useArticlePrefetch();
  // Full metadata: Author · Category · Reading time
  const metadataText = getArticleMetadata(article);

  // Generate article route - featured articles start from beginning
  const articleHref = getArticleRoute(article.id, {
    disableAutoScroll: isFeaturedArticle,
    source: isFeaturedArticle ? 'featured' : undefined,
  });

  const handlePress = useCallback(() => {
    router.push(articleHref);
  }, [router, articleHref]);

  // Warm the detail cache while the press feedback plays
  const handlePressIn = useCallback(() => {
    prefetchArticle(article.id);
  }, [prefetchArticle, article.id]);

  const card = (
    <BaseCard
      elevation={elevation}
      style={bookmarkable ? styles.railFill : style}
      contentStyle={styles.railFill}
      testID={testID}
      onPress={handlePress}
      onPressIn={handlePressIn}
    >
      <ArticleCardContent
        title={title}
        imageUrl={imageUrl}
        summary={summary}
        metadataText={metadataText}
        articleId={article.id}
      />
    </BaseCard>
  );

  if (!bookmarkable) return card;
  return (
    <View style={style}>
      {card}
      <View style={styles.bookmark}>
        <ArticleBookmarkButton overImage article={article} articleId={article.id} title={title} />
      </View>
    </View>
  );
}

/** The editorial layout is independent of navigation, prefetch and bookmarks. */
export function ArticleCardContent({
  title,
  summary,
  imageUrl,
  metadataText,
  articleId,
}: Pick<ArticleCardProps, 'title' | 'summary'> & {
  imageUrl: string | number;
  metadataText: string;
  articleId: number;
}) {
  const { crowded, wrapArticleText } = useTextLayout();

  return (
    <>
      <EnhancedImage
        style={styles.image}
        source={imageUrl}
        recyclingKey={`article-${articleId}`}
        transition={TIMING_CONSTANTS.TRANSITION_DELAY}
      />
      <View style={styles.contentContainer}>
        <ThemedText
          type={crowded ? 'heading3' : 'heading2'}
          textBreakStrategy="balanced"
          numberOfLines={wrapArticleText ? undefined : TITLE_LINES}
        >
          {title}
        </ThemedText>
        <ThemedText
          type="label"
          colorName="secondaryText"
          numberOfLines={wrapArticleText ? undefined : 1}
        >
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
    </>
  );
}
