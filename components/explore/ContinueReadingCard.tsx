import { StyleSheet, View } from 'react-native';

import { BaseCard, ProgressBar } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { EnhancedImage } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleMetadataWithoutCategory } from '@/utils/stringUtils';

import { ArticleBookmarkButton } from './ArticleBookmarkButton';

interface ContinueReadingCardProps {
  article: Article;
  progressPercentage?: number;
  onPress: (article: Article) => void;
}

/**
 * One text to resume: cover, title, byline, and how far it has been read along
 * the foot. The only article on Explore with a surface, because picking up where
 * you stopped is one act on the whole of it.
 */
export function ContinueReadingCard({
  article,
  progressPercentage = 0,
  onPress,
}: ContinueReadingCardProps) {
  const colors = useColors();
  const prefetchArticle = useArticlePrefetch();
  // In a narrow text column, put the cover and bookmark above the title.
  const { crowded: stacked, wrapArticleText } = useTextLayout();
  const hasProgress = progressPercentage > 0;

  return (
    <BaseCard
      // A rail stretches every slot to its tallest card, but a card only takes
      // that height if each layer down to its content agrees to grow.
      contentStyle={styles.fill}
      style={styles.fill}
      onPress={() => onPress(article)}
      onPressIn={() => prefetchArticle(article.id)}
      trailingAction={
        <View pointerEvents="box-none" style={[styles.action, stacked && styles.topAction]}>
          <ArticleBookmarkButton article={article} articleId={article.id} title={article.title} />
        </View>
      }
    >
      <View
        style={[
          styles.content,
          styles.fill,
          stacked && styles.stackedContent,
          hasProgress && styles.withProgress,
        ]}
      >
        <EnhancedImage
          source={generateStorageUrl('images', article.image_url)}
          style={styles.cover}
          transition={TIMING_CONSTANTS.TRANSITION_DELAY}
          recyclingKey={`article-${article.id}`}
        />
        <View style={!stacked && styles.text}>
          <ThemedText type="bodyBold" numberOfLines={wrapArticleText ? undefined : 2}>
            {article.title}
          </ThemedText>
          <ThemedText type="caption" numberOfLines={wrapArticleText ? undefined : 1}>
            {getArticleMetadataWithoutCategory(article)}
          </ThemedText>
        </View>
      </View>

      {hasProgress && (
        <ProgressBar
          progress={progressPercentage}
          height={LAYOUT.SPACING.TINY}
          fillColor={colors.readingProgressIndicator}
          backgroundColor={colors.readingProgressBackground}
          style={styles.progress}
        />
      )}
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
    minHeight: LAYOUT.CARD.HEIGHT.LIST_ITEM,
    padding: LAYOUT.SPACING.SMALL,
    paddingEnd: MIN_TOUCH_TARGET.MEDIUM + LAYOUT.SPACING.SMALL,
  },
  stackedContent: {
    alignItems: 'stretch',
    flexDirection: 'column',
    gap: LAYOUT.SPACING.SMALL,
    padding: LAYOUT.CARD.PADDING.COMPACT,
    paddingEnd: LAYOUT.CARD.PADDING.COMPACT,
  },
  // Room for the bar with the card's own padding under and over it.
  withProgress: { paddingBottom: LAYOUT.SPACING.SMALL * 2 + LAYOUT.PROGRESS_BAR.HEIGHT },
  text: {
    flex: 1,
    gap: LAYOUT.SPACING.HALF_TINY,
  },
  cover: {
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    height: LAYOUT.CARD.IMAGE.THUMBNAIL.HEIGHT,
    width: LAYOUT.CARD.IMAGE.THUMBNAIL.WIDTH,
  },
  action: {
    bottom: 0,
    end: LAYOUT.SPACING.TINY,
    justifyContent: 'center',
    position: 'absolute',
    top: 0,
  },
  topAction: {
    bottom: 'auto',
    top: LAYOUT.SPACING.SMALL,
  },
  // Inside the card on its padding, under the text. On the bottom edge itself the
  // corners cut the bar to a sliver, and on a light page it hung off the card.
  progress: {
    bottom: LAYOUT.SPACING.SMALL,
    left: LAYOUT.SPACING.SMALL,
    position: 'absolute',
    right: LAYOUT.SPACING.SMALL,
    width: 'auto',
  },
});
