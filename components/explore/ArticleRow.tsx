import type { ComponentType } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlaylistItemCard } from '@/components/playlist';
import { LIST_DRAW_DISTANCE_MULTIPLIER } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { useArticlePrefetch } from '@/hooks/articles/useArticlePrefetch';
import type { Article } from '@/types/articles.types';
import type { PressableLikeProps } from '@/types/ui/base.types';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getArticleMetadataWithoutCategory } from '@/utils/stringUtils';

interface ArticleRowProps {
  article: Article;
  /** Defaults to the catalogue's own subtitle (the metadata minus the category). */
  secondaryText?: string;
  progressPercentage?: number;
  onPress?: (article: Article) => void;
  /** Forwarded to the card. Inside the article reader, pass `ReaderPressable`. */
  PressableComponent?: ComponentType<PressableLikeProps>;
}

/**
 * An article as a row, wired to warm the reader's cache on press-in.
 *
 * The filter list, the search results and the reader's
 * "More from …" lists each mapped an `Article` onto a `PlaylistItemCard` by
 * hand — and all but one prefetched the article on press-in while the
 * reader's own related rows, the one place a learner goes straight from one
 * text to the next, did not.
 */
export function ArticleRow({
  article,
  secondaryText,
  progressPercentage,
  onPress,
  PressableComponent,
}: ArticleRowProps) {
  const prefetchArticle = useArticlePrefetch();

  return (
    <PlaylistItemCard
      title={article.title}
      secondaryText={secondaryText ?? getArticleMetadataWithoutCategory(article)}
      imageUrl={generateStorageUrl('images', article.image_url)}
      articleId={article.id}
      progressPercentage={progressPercentage}
      onPress={onPress ? () => onPress(article) : undefined}
      onPressIn={() => prefetchArticle(article.id)}
      PressableComponent={PressableComponent}
    />
  );
}

/** How far past the viewport a FlashList of article rows renders ahead. */
export const ARTICLE_LIST_DRAW_DISTANCE =
  LAYOUT.CARD.HEIGHT.ARTICLE_ROW * LIST_DRAW_DISTANCE_MULTIPLIER;

/**
 * The content inset of a full-screen list of article rows, which own the gutter.
 *
 * Pass `automaticInset` with `contentInsetAdjustmentBehavior="automatic"`: UIKit
 * then clears the bottom bars itself, and adding them here left a second one's
 * worth of blank page under the last row.
 */
export function useArticleListContentStyle({ automaticInset = false } = {}) {
  const insets = useSafeAreaInsets();
  const bottomInset = automaticInset && Platform.OS === 'ios' ? 0 : insets.bottom;
  return {
    paddingTop: LAYOUT.SPACING.TINY,
    paddingBottom: LAYOUT.SCREEN_PADDING.bottomDefault + bottomInset,
  };
}
