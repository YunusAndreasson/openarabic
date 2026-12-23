import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { JSX } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { SectionLabel } from '@/components/common';
import { useToast } from '@/components/providers';
import {
  ArticleList,
  ContinueReadingSection,
  DiscoverySections,
  FilterSection,
  GetStartedChecklist,
  HardestWordsSection,
  HorizontalFeaturedSection,
} from '@/components/explore';
import { LAYOUT } from '@/constants/layout';
import { articleQueries, readingProgressQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { useExploreCatalog } from '@/hooks/explore/useExploreCatalog';
import { useExploreRails } from '@/hooks/explore/useExploreRails';
import { useOnboardingChecklist } from '@/hooks/onboarding/useOnboardingChecklist';
import { useOpenFirstText } from '@/hooks/onboarding/useOpenFirstText';
import { useMiniPlayerClearance } from '@/hooks/audio/useMiniPlayerClearance';
import { useTabBarAutoHide } from '@/hooks/ui/useTabBarAutoHide';
import type { CategoryId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import { mediumFeedback } from '@/utils/haptics';
import { getCategoryFilterRoute } from '@/utils/routeBuilders';

/**
 * Generic helper to build entities (categories/authors) with article counts
 * All categories/authors are guaranteed to have articles
 */
function buildEntitiesWithCounts<T extends { id: number; name: string }>(
  entities: T[],
  counts: Record<number, number>,
): (T & { count: number })[] {
  return entities.map(entity => ({
    ...entity,
    count: counts[entity.id] || 0,
  }));
}

/**
 * Why a refresh brought nothing, or null. Invalidating settles the same way
 * whether the refetch worked, failed or is waiting for a connection, so the
 * catalogue itself has to say.
 */
function refreshFailure(queryClient: QueryClient): string | null {
  const catalogue = queryClient.getQueryState(articleQueries.all().queryKey);
  if (catalogue?.fetchStatus === 'paused') return STRINGS.NO_INTERNET_CONNECTION;
  return catalogue?.status === 'error' ? STRINGS.FAILED_TO_LOAD_ARTICLES : null;
}

export default function ExploreScreen(): JSX.Element {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const tabBarAutoHide = useTabBarAutoHide();
  // The feed used to end on a brand footer whose dimmed ring logo read as a
  // stalled loading spinner under the last rail. It now ends on the same
  // clearance the other three tabs use, which also keeps the last rail out from
  // under the mini player — Explore was the one tab that let it cover content.
  const miniPlayerClearance = useMiniPlayerClearance();

  // No welcome toast on arrival from an empty state. The Playlist and Practice
  // empty states each send the learner here with their hint already read, and
  // the toast repeated that hint word for word four seconds later.

  const { data: categoriesData = [] } = useQuery(articleQueries.categories());
  // Ref for stable callback access to latest categoriesData
  const categoriesDataRef = useRef(categoriesData);
  useEffect(() => {
    categoriesDataRef.current = categoriesData;
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { articlesData, isCatalogLoading, hasCatalogFailed, refetchCatalog } =
    useExploreCatalog(isRefreshing);

  // A new learner starts inside a text, and finds the checklist on the way out
  const checklist = useOnboardingChecklist(articlesData);
  useOpenFirstText(articlesData, checklist);

  // Every article rail on the tab, chosen together so no text appears twice
  const rails = useExploreRails(articlesData, refreshKey, checklist.isChecklistVisible);

  // Build category counts from articles
  const categoryCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const article of articlesData) {
      counts[article.category.id] = (counts[article.category.id] || 0) + 1;
    }
    return counts;
  }, [articlesData]);

  // Build categories list with counts (only show categories with articles, sorted alphabetically)
  const categoriesWithArticles = useMemo(
    () =>
      buildEntitiesWithCounts(categoriesData, categoryCounts)
        .filter(c => c.count > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [categoriesData, categoryCounts],
  );

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    mediumFeedback(); // Confirm the committed pull-to-refresh gesture (RN RefreshControl doesn't fire one).
    // Nothing below rejects: each refetch reports through its own query.
    // Force complete cache invalidation for immediate data update using helpers
    const baseQueries = articleQueries.invalidateAll(queryClient);

    // Add user-specific queries if authenticated
    const userQueries = user?.id
      ? readingProgressQueries.invalidateAll(queryClient, user.id)
      : Promise.resolve();

    await Promise.allSettled([baseQueries, userQueries]);

    const failure = refreshFailure(queryClient);
    if (failure) showToast(failure, undefined, ToastType.ERROR);
    // A new selection only once there is something new to select from.
    else setRefreshKey(prev => prev + 1);
    setIsRefreshing(false);
  }, [isRefreshing, queryClient, showToast, user]);

  const handleRefreshRequest = useCallback(() => {
    void handleRefresh();
  }, [handleRefresh]);

  const handleSelectFilter = useCallback((id: number, _name?: string, filterType?: string) => {
    if (filterType === 'category') {
      const category = categoriesDataRef.current.find(c => c.id === id);
      if (category) {
        router.push(getCategoryFilterRoute(id as CategoryId, category.name));
      }
    }
  }, []);

  // Optimized header component - memoize individual sections
  const headerSections = useMemo(() => {
    const sections = [];

    // First-run "Get started" checklist (renders null once completed/suppressed)
    sections.push(
      <GetStartedChecklist key="get-started" articlesData={articlesData} checklist={checklist} />,
    );

    // Continue reading, or Getting started — absent while the checklist is up
    if (rails.lead) {
      sections.push(<ContinueReadingSection key="continue-reading" rail={rails.lead} />);
    }

    // Featured articles (intelligent selection of unread articles)
    sections.push(
      <HorizontalFeaturedSection key="featured" articles={rails.featured} isFirst={!rails.lead} />,
    );

    // Categories section
    sections.push(
      <View key="categories-wrapper">
        <SectionLabel title={STRINGS.SECTION_CATEGORIES} />
        <FilterSection
          items={categoriesWithArticles}
          onSelect={handleSelectFilter}
          filterType="category"
        />
      </View>,
    );

    // The words the learner keeps forgetting. Between the topic grid and the
    // discovery rails deliberately: the three article rails above stay
    // contiguous, and this is the change of pace before the browse block
    // resumes. Self-contained — it owns its own query, so it is not in the
    // dependency list below and does not need to be.
    sections.push(<HardestWordsSection key="hardest-words" />);

    // Discovery sections (compact horizontal cards: beginner, short reads, long reads, advanced)
    sections.push(<DiscoverySections key="discovery" rails={rails.discovery} />);

    return sections;
  }, [articlesData, rails, categoriesWithArticles, handleSelectFilter, checklist]);

  return (
    <ArticleList
      // No horizontal padding on the scroll container — each section owns the
      // standard screen inset so horizontal rails can bleed edge-to-edge.
      //
      // Scroll direction drives the tab bar out of the way on Android; on iOS
      // UIKit reads this same scroll view itself. See `useTabBarAutoHide`.
      {...tabBarAutoHide}
      isRefreshing={isRefreshing}
      isLoading={isCatalogLoading}
      isError={hasCatalogFailed}
      onRetry={() => void refetchCatalog()}
      ListHeaderComponent={<>{headerSections}</>}
      contentContainerStyle={{ paddingBottom: miniPlayerClearance }}
      progressViewOffset={LAYOUT.SPACING.XLARGE}
      onRefresh={handleRefreshRequest}
    />
  );
}

// Let parent _layout.tsx stack handle header; no local options needed.
