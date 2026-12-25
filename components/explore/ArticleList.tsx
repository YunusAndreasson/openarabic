import { useState, type ReactElement } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';

import { ErrorState, LoadingState } from '@/components/common';
import { CenteredTabState } from '@/components/common/CenteredTabState';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { createExternalStore } from '@/utils/createExternalStore';

import { FeedReach } from './feedReach';

/** How often a scroll on iOS reports how far down it is, in ms. */
const REACH_THROTTLE_MS = 100;

interface ArticleListProps {
  onRefresh?: () => void;
  ListHeaderComponent?: ReactElement | null;
  contentContainerStyle?: ViewStyle;
  progressViewOffset?: number;
  isRefreshing?: boolean;
  /** The catalogue has not arrived yet: the feed is replaced by a loader. */
  isLoading?: boolean;
  /** The catalogue failed and nothing is cached: the feed is replaced by a retry. */
  isError?: boolean;
  onRetry?: () => void;
  /**
   * Scroll passthrough. Explore is a tab root, and the tab bar's hide-on-scroll
   * is driven from the direction of this scroll view — see `useTabBarAutoHide`.
   */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle?: number;
}

/**
 * ArticleList component that renders featured articles and filter sections.
 * Uses ScrollView since there are no list items — all content is in the header.
 * Each horizontal section (featured, continue reading, discovery) renders its own
 * inner ScrollView; we don't need FlashList here.
 *
 * The loading and error states render INSIDE the scroll view rather than in
 * its place, so pull-to-refresh keeps working on a tab that has nothing else
 * to show.
 */
export function ArticleList({
  onRefresh,
  ListHeaderComponent,
  contentContainerStyle,
  progressViewOffset = LAYOUT.SPACING.XLARGE,
  isRefreshing = false,
  isLoading = false,
  isError = false,
  onRetry,
  onScroll,
  scrollEventThrottle,
}: ArticleListProps) {
  const colors = useColors();
  const [reach] = useState(() => createExternalStore(0));
  const noteReach = (offset: number, screen: number) =>
    reach.update(furthest => Math.max(furthest, offset + 2 * screen));

  const refreshControl = (
    <RefreshControl
      colors={[colors.tint]}
      progressBackgroundColor={colors.background}
      refreshing={isRefreshing}
      tintColor={colors.tint}
      progressViewOffset={progressViewOffset}
      // Called directly. It was wrapped in startTransition, which demoted
      // the refresh's first update — the spinner — to a transition, while
      // the heavy work after its await ran outside it anyway.
      onRefresh={onRefresh}
    />
  );

  if (isLoading || isError) {
    return (
      <CenteredTabState testID="explore-feed" refreshControl={refreshControl}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <ErrorState message={STRINGS.FAILED_TO_LOAD_ARTICLES} onRetry={onRetry} />
        )}
      </CenteredTabState>
    );
  }

  return (
    <ScrollView
      testID="explore-feed"
      onLayout={event => noteReach(0, event.nativeEvent.layout.height)}
      onScroll={event => {
        const { contentOffset, layoutMeasurement } = event.nativeEvent;
        noteReach(contentOffset.y, layoutMeasurement.height);
        onScroll?.(event);
      }}
      scrollEventThrottle={scrollEventThrottle ?? REACH_THROTTLE_MS}
      // `flex: 1` makes the ScrollView fill the route's content view — required
      // so UIKit treats it as the screen's primary scrollable and runs the
      // large-title collapse on scroll. Background is set so we don't see the
      // route's underlying chrome through any gaps.
      style={[styles.flex, { backgroundColor: colors.background }]}
      contentContainerStyle={contentContainerStyle}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      // Required for iOS native large title collapse on scroll
      contentInsetAdjustmentBehavior="automatic"
    >
      <FeedReach value={reach}>{ListHeaderComponent}</FeedReach>
    </ScrollView>
  );
}

ArticleList.displayName = 'ArticleList';

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
