import { exploreRailBasis } from '@/utils/layoutUtils';
import { memo } from 'react';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { LAYOUT } from '@/constants/layout';

import { SnapRail } from '@/components/common';
import type { ArticleRailItem } from '@/hooks/explore/useExploreRails';
import type { Article } from '@/types/articles.types';

import { ContinueReadingCard } from './ContinueReadingCard';

const CARD_WIDTH_RATIO = 0.76;

interface ArticleRailProps {
  items: ArticleRailItem[];
  /** Namespaces card keys by rail */
  keyPrefix: string;
  onArticlePress: (article: Article) => void;
}

/**
 * Horizontal snap rail of compact article cards, for "Continue reading" and
 * "Getting started" on Explore. Cards rather than the cover tiles the browse
 * shelves use: each one is an object to resume, with its progress along the foot.
 * Full-bleed: cards scroll under the screen edges while the resting position
 * keeps the first card on the standard screen padding, flush with the section
 * label above it.
 */
const ArticleRailComponent = ({ items, keyPrefix, onArticlePress }: ArticleRailProps) => {
  const { width, crowded } = useTextLayout();
  const basis = exploreRailBasis(width);
  const itemWidth =
    items.length === 1
      ? basis - 2 * LAYOUT.SCREEN_HORIZONTAL_PADDING
      : basis * (crowded ? 0.84 : CARD_WIDTH_RATIO);

  return (
    <SnapRail itemWidth={itemWidth}>
      {items.map(({ article, progress }) => (
        <ContinueReadingCard
          key={`${keyPrefix}-${article.id}`}
          article={article}
          progressPercentage={progress}
          onPress={onArticlePress}
        />
      ))}
    </SnapRail>
  );
};

export const ArticleRail = memo(ArticleRailComponent);
ArticleRail.displayName = 'ArticleRail';
