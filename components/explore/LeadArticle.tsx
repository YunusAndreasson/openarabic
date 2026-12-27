import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { COVER_ASPECT, LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import type { Article } from '@/types/articles.types';
import { getArticleRoute } from '@/utils/routeBuilders';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleMetadataWithoutCategory, getCategoryArabicName } from '@/utils/stringUtils';

import { CoverCard } from './CoverCard';

interface LeadArticleProps {
  article: Article;
  /** Beside other covers on a wide window it is one of them, and takes their corners. */
  inset?: boolean;
  testID?: string;
}

/**
 * The text Explore opens on. Its photograph runs from edge to edge and is shown
 * whole, the way the reader opens on it a moment later.
 */
export function LeadArticle({ article, inset = false, testID }: LeadArticleProps) {
  const router = useRouter();
  const prefetchArticle = useArticlePrefetch();

  return (
    <CoverCard
      coverStyle={[styles.cover, inset && styles.insetCover]}
      imageUrl={generateStorageUrl('images', article.image_url)}
      priority="high"
      recyclingKey={`article-${article.id}`}
      testID={testID}
      onPress={coverFrom =>
        // Unread, so it starts from the beginning.
        router.push(
          getArticleRoute(article.id, { disableAutoScroll: true, source: 'featured', coverFrom }),
        )
      }
      // Warm the detail cache while the press feedback plays
      onPressIn={() => prefetchArticle(article.id)}
    >
      <LeadArticleText
        title={article.title}
        metadataText={getArticleMetadataWithoutCategory(article)}
        topic={getCategoryArabicName(article.category.name)}
        inset={inset}
      />
    </CoverCard>
  );
}

/** The words under the photograph, independent of navigation and prefetch. */
export function LeadArticleText({
  title,
  metadataText,
  topic,
  inset = false,
}: {
  title: string;
  metadataText: string;
  /** The topic's Arabic name. */
  topic?: string;
  inset?: boolean;
}) {
  return (
    <View style={[styles.text, !inset && styles.gutter]}>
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
  cover: { aspectRatio: COVER_ASPECT },
  insetCover: { borderRadius: LAYOUT.BORDER_RADIUS.CONTROL },
  gutter: { paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING },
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
