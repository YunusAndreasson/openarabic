import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { ArticleBookmarkButton } from './ArticleBookmarkButton';
import { exploreRailBasis } from '@/utils/layoutUtils';
import { EnhancedImage } from '@/components/ui';
import { BaseCard } from '@/components/common';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { GOLDEN_RATIO, LAYOUT } from '@/constants/layout';
import { getArticleRoute } from '@/utils/routeBuilders';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useColors } from '@/hooks/theme/useColors';
import type { Article } from '@/types/articles.types';
import type { BaseCardProps } from '@/types/ui/card.types';
import { getArticleMetadata } from '@/utils/stringUtils';

// Static constants - computed once at module load
/** The scrim covers the lower part of the image, behind the overlaid title. */
const GRADIENT_HEIGHT_RATIO = 0.6;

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

const styles = StyleSheet.create({
  bookmarkableCard: { flex: 1 },
  bookmark: {
    position: 'absolute',
    top: LAYOUT.SPACING.SMALL,
    end: LAYOUT.SPACING.SMALL,
  },
  contentContainer: {
    paddingHorizontal: LAYOUT.CARD.PADDING.COMFORTABLE, // 16px - consistent with image overlay
    paddingTop: LAYOUT.SPACING.TINY, // 4px - tight proximity to overlay meta (Gestalt)
    paddingBottom: LAYOUT.CARD.PADDING.COMFORTABLE, // 16px - breathing room at card bottom
  },
  gradientOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  image: {
    borderRadius: LAYOUT.CARD.RADIUS,
    height: '100%',
    width: '100%',
  },
  imageContainer: {
    borderTopLeftRadius: LAYOUT.CARD.RADIUS,
    borderTopRightRadius: LAYOUT.CARD.RADIUS,
    position: 'relative',
    width: '100%',
  },
  expandedTitle: {
    gap: LAYOUT.SPACING.TINY,
    paddingHorizontal: LAYOUT.CARD.PADDING.COMFORTABLE,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  overlayTextContainer: {
    bottom: 0,
    gap: LAYOUT.SPACING.TINY, // 4px - tight title/author grouping
    left: 0,
    paddingBottom: LAYOUT.SPACING.SMALL, // 8px - closer to summary below
    paddingHorizontal: LAYOUT.CARD.PADDING.COMFORTABLE, // 16px - consistent horizontal padding
    position: 'absolute',
    right: 0,
  },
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
      style={bookmarkable ? styles.bookmarkableCard : style}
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
        isFeaturedArticle={isFeaturedArticle}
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
  isFeaturedArticle = false,
}: Pick<ArticleCardProps, 'title' | 'summary' | 'isFeaturedArticle'> & {
  imageUrl: string | number;
  metadataText: string;
  articleId: number;
}) {
  const colors = useColors();
  const { width: windowWidth, wrapArticleText: wrapText } = useTextLayout();
  // Sized from the full-width card even inside the narrower slider, so every
  // article image has the same height. From the live window, not the launch
  // width: an Android 16 tablet or foldable resizes under a running app.
  const imageHeight = Math.round(
    ((isFeaturedArticle ? exploreRailBasis(windowWidth) : windowWidth) -
      LAYOUT.SCREEN_HORIZONTAL_PADDING * 2) /
      GOLDEN_RATIO,
  );
  const gradientHeight = Math.round(imageHeight * GRADIENT_HEIGHT_RATIO);

  // A native gradient, not a Skia canvas: this card repeats down a list, and a
  // canvas per row is a GPU surface per row for what is a static scrim.
  const gradientStyle = {
    backgroundImage: `linear-gradient(to bottom, ${colors.cardGradient.join(', ')})`,
  };

  const heading = (
    <>
      <ThemedText
        colorName={wrapText ? 'text' : 'cardOverlayHeading'}
        numberOfLines={wrapText ? undefined : 2}
        // The 24pt bold role as it stands. This used to rebuild it locally from
        // `body` — and with the 18pt card-title tracking, so the largest title
        // on Explore was set looser than the section labels around it.
        type="heading2"
      >
        {title}
      </ThemedText>
      <ThemedText
        colorName={wrapText ? 'secondaryText' : 'cardOverlayAuthor'}
        numberOfLines={wrapText ? undefined : 1}
        type="label"
      >
        {metadataText}
      </ThemedText>
    </>
  );

  return (
    <>
      <View style={[styles.imageContainer, { height: imageHeight }]}>
        <EnhancedImage
          style={styles.image}
          source={imageUrl}
          recyclingKey={`article-${articleId}`}
          transition={TIMING_CONSTANTS.TRANSITION_DELAY}
        />
        {!wrapText && (
          <>
            <View
              style={[styles.gradientOverlay, { height: gradientHeight }, gradientStyle]}
              pointerEvents="none"
            />
            <View style={styles.overlayTextContainer}>{heading}</View>
          </>
        )}
      </View>

      {wrapText && <View style={styles.expandedTitle}>{heading}</View>}
      <View style={styles.contentContainer}>
        <ThemedText type="caption" numberOfLines={wrapText ? undefined : 4}>
          {summary}
        </ThemedText>
      </View>
    </>
  );
}
