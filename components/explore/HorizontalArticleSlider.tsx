import { memo } from 'react';
import { useSharedValue } from 'react-native-reanimated';

import { SnapRail } from '@/components/common';
import { MAX_FEATURED_ARTICLES } from '@/hooks/articles/useMultipleFeaturedArticles';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { exploreRailBasis } from '@/utils/layoutUtils';

import { ArticleCard } from './ArticleCard';

interface HorizontalArticleSliderProps {
  articles: Article[];
}

// Calculate card width based on screen width and spacing. The gap between cards
// and the snap interval come from `SnapRail`, which owns both.
const CARD_WIDTH_RATIO = 0.84;

/** The featured rail. Its covers drift against the scroll — see `CoverCard`. */
const HorizontalArticleSliderComponent = ({ articles }: HorizontalArticleSliderProps) => {
  const { width } = useTextLayout();
  const scrollOffset = useSharedValue(0);
  if (!articles.length) return null;

  return (
    <SnapRail itemWidth={exploreRailBasis(width) * CARD_WIDTH_RATIO} scrollOffset={scrollOffset}>
      {articles.slice(0, MAX_FEATURED_ARTICLES).map(article => (
        <ArticleCard
          key={`featured-${article.id}`}
          article={article}
          testID={`slider-article-${article.id}`}
        />
      ))}
    </SnapRail>
  );
};

export const HorizontalArticleSlider = memo(HorizontalArticleSliderComponent);
HorizontalArticleSlider.displayName = 'HorizontalArticleSlider';
