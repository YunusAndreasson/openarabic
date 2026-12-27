import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { COVER_ASPECT, LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import type { ArticleRailItem } from '@/hooks/explore/useExploreRails';
import { useOpenText } from '@/hooks/explore/useOpenText';
import { isHalfRead } from '@/utils/progressUtils';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleMetadataWithoutCategory, getCategoryArabicName } from '@/utils/stringUtils';

import { CoverCard } from './CoverCard';

interface LeadArticleProps extends ArticleRailItem {
  /** The one the page opens on. */
  isFirst?: boolean;
  /** Fades the words as the photograph is swiped out of its place. */
  textStyle?: ComponentProps<typeof Animated.View>['style'];
  testID?: string;
}

/**
 * One of the texts Explore opens on. Its photograph stands in the page's margins with
 * rounded corners, like every other cover: edge to edge is the open text.
 */
export function LeadArticle({
  article,
  progress,
  isFirst = false,
  textStyle,
  testID,
}: LeadArticleProps) {
  const openText = useOpenText();
  const prefetchArticle = useArticlePrefetch();

  return (
    <CoverCard
      coverStyle={styles.cover}
      imageUrl={generateStorageUrl('images', article.image_url)}
      priority={isFirst ? 'high' : 'normal'}
      recyclingKey={`article-${article.id}`}
      testID={testID}
      onPress={coverFrom =>
        openText(article.id, {
          disableAutoScroll: !isHalfRead(progress),
          source: 'featured',
          coverFrom,
        })
      }
      // Warm the detail cache while the press feedback plays
      onPressIn={() => prefetchArticle(article.id)}
    >
      <Animated.View style={textStyle}>
        <LeadArticleText
          title={article.title}
          metadataText={getArticleMetadataWithoutCategory(article, progress)}
          topic={getCategoryArabicName(article.category.name)}
        />
      </Animated.View>
    </CoverCard>
  );
}

/** The words under the photograph, independent of navigation and prefetch. */
export function LeadArticleText({
  title,
  metadataText,
  topic,
}: {
  title: string;
  metadataText: string;
  /** The topic's Arabic name. */
  topic?: string;
}) {
  return (
    <View style={styles.text}>
      <ThemedText type="heading2">{title}</ThemedText>
      <View style={styles.byline}>
        <ThemedText type="caption" style={styles.metadata}>
          {metadataText}
        </ThemedText>
        {topic && (
          <View style={styles.topic}>
            <ThemedText
              type="arabicCompact"
              colorName="secondaryText"
              numberOfLines={1}
              style={styles.topicName}
            >
              {topic}
            </ThemedText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The size of a card, and a card's corners.
  cover: { aspectRatio: COVER_ASPECT, borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM },
  text: {
    gap: LAYOUT.SPACING.TINY,
    paddingTop: LAYOUT.SPACING.LARGE,
  },
  byline: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  metadata: { flex: 1 },
  // The Arabic box is taller than the line it sits on, and must not make it taller.
  topic: { marginVertical: -LAYOUT.SPACING.MEDIUM },
  topicName: { fontSize: LAYOUT.TYPOGRAPHY.SCALE.SECTION },
});
