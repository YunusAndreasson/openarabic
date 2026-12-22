import { useRouter } from 'expo-router';
import { Fragment, memo, useCallback } from 'react';

import { SectionLabel, SnapRail } from '@/components/common';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { LAYOUT } from '@/constants/layout';
import { getArticleRoute } from '@/utils/routeBuilders';
import type { DiscoveryRail } from '@/hooks/explore/useExploreRails';
import type { Article } from '@/types/articles.types';

import { ArticleTile } from './ArticleTile';

const TILE_WIDTH = LAYOUT.SPACING.XXXLARGE * 3 + LAYOUT.SPACING.MEDIUM; // 156
/** With large text a tile widens with it, but always leaves the next one in sight. */
const TILE_MAX_RATIO = 0.84;

interface DiscoverySectionsProps {
  /** Chosen by `useExploreRails`: unread texts, none shown elsewhere on the tab */
  rails: DiscoveryRail[];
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
        <Fragment key={rail.key}>
          <SectionLabel title={rail.title} />
          <SnapRail itemWidth={tileWidth}>
            {rail.items.map(({ article }) => (
              <ArticleTile
                key={`${rail.key}-${article.id}`}
                article={article}
                onPress={handleArticlePress}
              />
            ))}
          </SnapRail>
        </Fragment>
      ))}
    </>
  );
};

export const DiscoverySections = memo(DiscoverySectionsComponent);
DiscoverySections.displayName = 'DiscoverySections';
