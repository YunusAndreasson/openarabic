import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { COVER_ASPECT, LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import type { CoverFrame } from '@/utils/coverFrame';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleTileMetadata } from '@/utils/stringUtils';

import { CoverCard } from './CoverCard';

const TITLE_LINES = 2;

interface ArticleTileProps {
  article: Article;
  onPress: (article: Article, coverFrom: CoverFrame | undefined) => void;
}

/** A text under the lead or on a shelf: its cover, whole, with the title under it. */
export function ArticleTile({ article, onPress }: ArticleTileProps) {
  const prefetchArticle = useArticlePrefetch();

  return (
    <CoverCard
      coverStyle={styles.cover}
      imageUrl={generateStorageUrl('images', article.image_url)}
      recyclingKey={`article-${article.id}`}
      onPress={coverFrom => onPress(article, coverFrom)}
      onPressIn={() => prefetchArticle(article.id)}
    >
      <ArticleTileText title={article.title} metadataText={getArticleTileMetadata(article)} />
    </CoverCard>
  );
}

export function ArticleTileText({ title, metadataText }: { title: string; metadataText: string }) {
  const { wrapArticleText } = useTextLayout();

  return (
    <View style={styles.text}>
      <ThemedText type="bodyBold" numberOfLines={wrapArticleText ? undefined : TITLE_LINES}>
        {title}
      </ThemedText>
      <ThemedText type="caption" numberOfLines={wrapArticleText ? undefined : 1}>
        {metadataText}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    aspectRatio: COVER_ASPECT,
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
  },
  text: {
    gap: LAYOUT.SPACING.HALF_TINY,
    paddingTop: LAYOUT.SPACING.SMALL,
  },
});
