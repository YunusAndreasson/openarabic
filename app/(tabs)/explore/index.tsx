import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { JSX } from 'react';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { View } from 'react-native';

import { SectionLabel } from '@/components/common';
import { useToast } from '@/components/providers';
import {
  ArticleList,
  ArticleShelf,
  FilterSection,
  HalfReadSection,
  HardestWordsSection,
  NextStep,
  OpeningPlaceholder,
  OpeningSection,
} from '@/components/explore';
import { LAYOUT } from '@/constants/layout';
import { articleQueries, readingProgressQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useFocusedLocalDay } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useExploreCatalog } from '@/hooks/explore/useExploreCatalog';
import { useExploreRails, type Shelf } from '@/hooks/explore/useExploreRails';
import { useOnboardingChecklist } from '@/hooks/onboarding/useOnboardingChecklist';
import { useOpenFirstText } from '@/hooks/onboarding/useOpenFirstText';
import { useMiniPlayerClearance } from '@/hooks/audio/useMiniPlayerClearance';
import { useStructuralSharing } from '@/hooks/ui/useStructuralSharing';
import { useTabBarAutoHide } from '@/hooks/ui/useTabBarAutoHide';
import type { Article } from '@/types/articles.types';
import type { CategoryId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import { lightFeedback } from '@/utils/haptics';
import { getCategoryFilterRoute } from '@/utils/routeBuilders';

/** The shelves before their first turn to render. */
const NO_SHELVES: Shelf[] = [];

/** The topics the texts are filed under, by name. The texts carry them, so the index needs no request of its own. */
function topicsOf(articles: Article[]) {
  const topics = new Map<number, { id: number; name: string; count: number }>();
  for (const { category } of articles) {
    const topic = topics.get(category.id) ?? { id: category.id, name: category.name, count: 0 };
    topic.count += 1;
    topics.set(category.id, topic);
  }
  return [...topics.values()].sort((a, b) => a.name.localeCompare(b.name));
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

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { articlesData, isCatalogLoading, hasCatalogFailed, refetchCatalog } =
    useExploreCatalog(isRefreshing);

  // A new learner starts inside a text, and finds the checklist on the way out
  const checklist = useOnboardingChecklist(articlesData);
  useOpenFirstText(articlesData, checklist);

  // Every text on the tab, chosen together so none appears twice
  const today = useFocusedLocalDay();
  // Worked out again on the way into a text, on the way out, and for every sentence
  // read there. The page is some fifty covers, and next to none of them change.
  const { halfRead, opening, words, discovery } = useStructuralSharing(
    useExploreRails(articlesData, refreshKey, today),
  );
  // Below the first screen, so what is on it does not wait for thirty more cards.
  const shelves = useDeferredValue(words ? [words, ...discovery] : discovery, NO_SHELVES);
  const [firstShelf, ...otherShelves] = shelves;

  const topics = useMemo(() => topicsOf(articlesData), [articlesData]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    // The pull has taken. UIKit taps here by itself, but not dependably through
    // RN's tinted RefreshControl (facebook/react-native#43388), and Android never.
    lightFeedback();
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

  const handleSelectTopic = useCallback((id: number, name?: string) => {
    router.push(getCategoryFilterRoute(id as CategoryId, name));
  }, []);

  return (
    <ArticleList
      // No horizontal padding on the scroll container — each section owns the
      // standard screen inset so horizontal rails can bleed edge-to-edge.
      //
      // Scroll direction drives the tab bar out of the way on Android; on iOS
      // UIKit reads this same scroll view itself. See `useTabBarAutoHide`.
      {...tabBarAutoHide}
      isRefreshing={isRefreshing}
      isError={hasCatalogFailed}
      onRetry={() => void refetchCatalog()}
      ListHeaderComponent={
        isCatalogLoading ? (
          <OpeningPlaceholder />
        ) : (
          <>
            <HalfReadSection items={halfRead} />
            <OpeningSection leads={opening.leads} pair={opening.pair} />
            <NextStep articlesData={articlesData} checklist={checklist} />
            {/* The page goes on in photographs, turns to words and the index, and
                comes back to photographs. All of it at once: ahead of the shelf over
                them, the topics stood on the first screen and were pushed off it. */}
            {shelves !== NO_SHELVES && (
              <>
                {firstShelf && <ArticleShelf shelf={firstShelf} large />}
                <HardestWordsSection />
                {topics.length > 0 && (
                  <View>
                    <SectionLabel title={STRINGS.SECTION_CATEGORIES} />
                    <FilterSection items={topics} onSelect={handleSelectTopic} />
                  </View>
                )}
                {otherShelves.map(shelf => (
                  <ArticleShelf key={shelf.key} shelf={shelf} />
                ))}
              </>
            )}
          </>
        )
      }
      contentContainerStyle={{ paddingBottom: miniPlayerClearance }}
      progressViewOffset={LAYOUT.SPACING.XLARGE}
      onRefresh={handleRefreshRequest}
    />
  );
}

// Let parent _layout.tsx stack handle header; no local options needed.
