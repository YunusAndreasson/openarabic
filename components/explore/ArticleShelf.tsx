import { useState } from 'react';

import { SectionLabel, SnapRail } from '@/components/common';
import { LAYOUT } from '@/constants/layout';
import type { Shelf } from '@/hooks/explore/useExploreRails';
import { useOpenText } from '@/hooks/explore/useOpenText';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { exploreRailBasis } from '@/utils/layoutUtils';

import { ArticleTile } from './ArticleTile';
import { useShelfReach } from './feedReach';

const TILE_WIDTH = LAYOUT.SPACING.XXXLARGE * 3 + LAYOUT.SPACING.MEDIUM; // 156
/** A large tile is this much of the screen: one photograph and the edge of the next. */
const LARGE_TILE_RATIO = 0.62;
/** With large text a tile widens with it, but always leaves the next one in sight. */
const TILE_MAX_RATIO = 0.84;

interface ArticleShelfProps {
  shelf: Shelf;
  /** The shelf that carries on from the photographs at the top of the page. */
  large?: boolean;
}

/** One row of texts to browse. Unread texts only, so every card opens at the top. */
export const ArticleShelf = ({ shelf, large = false }: ArticleShelfProps) => {
  const openText = useOpenText();
  const { width, fontScale } = useTextLayout();
  const [place, setPlace] = useState<{ top: number; bottom: number } | null>(null);
  const { isNear, isInSight } = useShelfReach(place);

  const restingWidth = large ? exploreRailBasis(width) * LARGE_TILE_RATIO : TILE_WIDTH;
  const tileWidth = Math.min(restingWidth * Math.max(1, fontScale), width * TILE_MAX_RATIO);

  return (
    <>
      <SectionLabel title={shelf.title} />
      <SnapRail
        itemWidth={tileWidth}
        picturesHeld={!isNear}
        isInSight={isInSight}
        onLayout={({ nativeEvent: { layout } }) =>
          setPlace({ top: layout.y, bottom: layout.y + layout.height })
        }
      >
        {shelf.articles.map(article => (
          <ArticleTile
            key={`${shelf.key}-${article.id}`}
            article={article}
            onPress={({ id }, coverFrom) =>
              openText(id, { disableAutoScroll: true, source: 'discovery', coverFrom })
            }
          />
        ))}
      </SnapRail>
    </>
  );
};
