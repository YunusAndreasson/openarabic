import { exploreRailBasis } from '@/utils/layoutUtils';
import { memo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { SnapRail } from '@/components/common';
import { MAX_FEATURED_ARTICLES } from '@/hooks/articles/useMultipleFeaturedArticles';

import { ArticleCard } from './ArticleCard';
import type { Article } from '@/types/articles.types';
import { buildArticleCardProps } from '@/utils/articleUtils';

interface HorizontalArticleSliderProps {
  articles: Article[];
}

// Calculate card width based on screen width and spacing. The gap between cards
// and the snap interval come from `SnapRail`, which owns both.
const CARD_WIDTH_RATIO = 0.84;
const styles = StyleSheet.create({ card: { flexGrow: 1 } });

/**
 * Horizontal slider displaying multiple articles in a swipeable ScrollView.
 * Snaps by a single interval, since every card is the same width.
 */
const HorizontalArticleSliderComponent = ({ articles }: HorizontalArticleSliderProps) => {
  const { width } = useWindowDimensions();
  if (!articles.length) return null;

  const displayArticles = articles.slice(0, MAX_FEATURED_ARTICLES);

  return (
    <SnapRail itemWidth={exploreRailBasis(width) * CARD_WIDTH_RATIO}>
      {displayArticles.map(article => (
        <ArticleCard
          bookmarkable
          key={`featured-${article.id}`}
          article={article}
          {...buildArticleCardProps(article)}
          elevation="hairline"
          style={styles.card}
          testID={`slider-article-${article.id}`}
          isFeaturedArticle={true}
        />
      ))}
    </SnapRail>
  );
};

export const HorizontalArticleSlider = memo(HorizontalArticleSliderComponent);
HorizontalArticleSlider.displayName = 'HorizontalArticleSlider';
