import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';

import { SectionLabel, SnapRail } from '@/components/common';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { LAYOUT } from '@/constants/layout';
import { getArticleRoute } from '@/utils/routeBuilders';
import type { DiscoveryRail } from '@/hooks/explore/useExploreRails';
import type { Article } from '@/types/articles.types';

import { ArticleTile } from './ArticleTile';
import { useFeedReached } from './feedReach';

const TILE_WIDTH = LAYOUT.SPACING.XXXLARGE * 3 + LAYOUT.SPACING.MEDIUM; // 156
/** With large text a tile widens with it, but always leaves the next one in sight. */
const TILE_MAX_RATIO = 0.84;

interface DiscoverySectionsProps {
  /** Chosen by `useExploreRails`: unread texts, none shown elsewhere on the tab */
  rails: DiscoveryRail[];
}

function Shelf({
  rail,
  tileWidth,
  onArticlePress,
}: {
  rail: DiscoveryRail;
  tileWidth: number;
  onArticlePress: (article: Article) => void;
}) {
  const [top, setTop] = useState<number | null>(null);
  const isNear = useFeedReached(top);

  return (
    <>
      <SectionLabel title={rail.title} />
      <SnapRail
        itemWidth={tileWidth}
        picturesHeld={!isNear}
        onLayout={event => setTop(event.nativeEvent.layout.y)}
      >
        {rail.items.map(({ article }) => (
          <ArticleTile
            key={`${rail.key}-${article.id}`}
            article={article}
            onPress={onArticlePress}
          />
        ))}
      </SnapRail>
    </>
  );
}

/**
 * The browse rails under the topic grid: Beginner friendly, Quick reads, Deep
 * dives, Advanced. They hold unread texts only, so every card opens at the top.
 */
const DiscoverySectionsComponent = ({ rails }: DiscoverySectionsProps) => {
  const router = useRouter();
  const { width, fontScale } = useTextLayout();
  const tileWidth = Math.min(TILE_WIDTH * Math.max(1, fontScale), width * TILE_MAX_RATIO);

  const handleArticlePress = useCallback(
    (article: Article) => {
      router.push(getArticleRoute(article.id, { disableAutoScroll: true, source: 'discovery' }));
    },
    [router],
  );

  if (rails.length === 0) return null;

  return (
    <>
      {rails.map(rail => (
        <Shelf
          key={rail.key}
          rail={rail}
          tileWidth={tileWidth}
          onArticlePress={handleArticlePress}
        />
      ))}
    </>
  );
};

export const DiscoverySections = memo(DiscoverySectionsComponent);
DiscoverySections.displayName = 'DiscoverySections';
