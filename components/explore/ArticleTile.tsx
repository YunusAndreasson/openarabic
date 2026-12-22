import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleTileMetadata } from '@/utils/stringUtils';

import { ArticleBookmarkButton } from './ArticleBookmarkButton';
import { CoverCard } from './CoverCard';

const TITLE_LINES = 2;

interface ArticleTileProps {
  article: Article;
  onPress: (article: Article) => void;
}

/** A text on a browse shelf: a small cover with its title under it. */
export function ArticleTile({ article, onPress }: ArticleTileProps) {
  const prefetchArticle = useArticlePrefetch();

  return (
    <CoverCard
      action={
        <ArticleBookmarkButton
          overImage
          article={article}
          articleId={article.id}
          title={article.title}
        />
      }
      coverStyle={styles.cover}
      imageUrl={generateStorageUrl('images', article.image_url)}
      recyclingKey={`article-${article.id}`}
      onPress={() => onPress(article)}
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
    aspectRatio: 4 / 3,
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
  },
  text: {
    gap: LAYOUT.SPACING.HALF_TINY,
    paddingTop: LAYOUT.SPACING.SMALL,
  },
});
