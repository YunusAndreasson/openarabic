import { StyleSheet, View } from 'react-native';

import { BaseCard, ProgressBar } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { EnhancedImage } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleMetadataWithoutCategory } from '@/utils/stringUtils';

interface ContinueReadingCardProps {
  article: Article;
  progressPercentage?: number;
  onPress: (article: Article) => void;
}

/**
 * One text to resume: its cover, and beside it the title, the byline and how far
 * it has been read. On the page, like every other text on Explore.
 */
export function ContinueReadingCard({
  article,
  progressPercentage = 0,
  onPress,
}: ContinueReadingCardProps) {
  const colors = useColors();
  const prefetchArticle = useArticlePrefetch();
  // In a narrow text column, put the cover above the title.
  const { crowded: stacked, wrapArticleText } = useTextLayout();
  return (
    <BaseCard
      // A rail stretches every slot to its tallest card, but a card only takes
      // that height if each layer down to its content agrees to grow.
      contentStyle={styles.fill}
      elevation="none"
      style={[styles.fill, styles.surface]}
      onPress={() => onPress(article)}
      onPressIn={() => prefetchArticle(article.id)}
    >
      <View style={[styles.content, styles.fill, stacked && styles.stackedContent]}>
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
          {progressPercentage > 0 && (
            <ProgressBar
              progress={progressPercentage}
              height={LAYOUT.SPACING.HALF_TINY}
              fillColor={colors.readingProgressIndicator}
              backgroundColor={colors.readingProgressBackground}
              style={styles.progress}
            />
          )}
        </View>
      </View>
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  // Square, or the corner cuts the end off the progress line.
  surface: { backgroundColor: 'transparent', borderRadius: LAYOUT.BORDER_RADIUS.NONE },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  stackedContent: {
    alignItems: 'stretch',
    flexDirection: 'column',
    gap: LAYOUT.SPACING.SMALL,
  },
  text: {
    flex: 1,
    gap: LAYOUT.SPACING.HALF_TINY,
  },
  cover: {
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    // As tall as a two-line title with its byline and progress beside it.
    aspectRatio: 4 / 3,
    width: LAYOUT.SPACING.XXXLARGE * 2 + LAYOUT.SPACING.SMALL, // 104
  },
  progress: { marginTop: LAYOUT.SPACING.SMALL },
});
