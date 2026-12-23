import { EmptyState, LoadingState } from '@/components/common';
import { FlashList } from '@shopify/flash-list';
import { type JSX, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { ThemedView } from '@/components/primitives/ThemedView';
import { TextLink } from '@/components/ui';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import type { ArticleSearchResult } from '@/hooks/articles/useArticleSearch';
import type { Article } from '@/types/articles.types';
import { DictionaryShortcut } from './DictionaryShortcut';
import { formatTextCount } from '@/utils/wordCountText';

import { ARTICLE_LIST_DRAW_DISTANCE, ArticleRow, useArticleListContentStyle } from './ArticleRow';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // The rows carry the screen gutter themselves, so the header brings its own.
  listHeader: {
    gap: LAYOUT.SPACING.TINY,
    paddingBottom: LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  emptyContainer: {
    paddingTop: LAYOUT.SPACING.XXLARGE,
  },
});

// Stable at module scope: FlashList v2 re-renders every visible cell when a
// list callback's identity changes.
// Refining a query re-ranks the rows. Holding the old first row in place would
// scroll the new best matches out of view above it.
const DISABLED_SCROLL_ANCHORING = { disabled: true };
const keyExtractor = (item: ArticleSearchResult) => `search-${item.article.id}`;

interface SearchResultListProps {
  results: ArticleSearchResult[];
  /** False until the query is long enough to search — the idle state. */
  hasQuery: boolean;
  isBodyLoading: boolean;
  isBodyError: boolean;
  loadError?: string;
  onRetryBody: () => void;
  onArticlePress: (article: Article) => void;
  onDictionaryPress: () => void;
}

/**
 * The search screen's results.
 *
 * It paints its own background rather than relying on the screen behind it,
 * matching `FilteredArticleView`. Not load-bearing — the screen's own
 * `ThemedView` already covers this area — but a list that owns its background
 * cannot be left translucent by a future reparenting.
 *
 * Everything that is not a result row — the count, and the notice about the
 * sentence corpus — rides INSIDE the list as its header rather than pinned
 * above it. On iOS the screen's `Stack.SearchBar` becomes a UISearchController,
 * and UIKit then lays content out from the top of the window, under the bars,
 * compensating only through the scroll view's own inset. A pinned sibling gets
 * no inset and paints behind the search bar, invisible — the bug that hid the
 * dictionary's sort bar for two releases (commit `b20a0695`).
 */
export const SearchResultList = ({
  results,
  hasQuery,
  isBodyLoading,
  isBodyError,
  loadError,
  onRetryBody,
  onArticlePress,
  onDictionaryPress,
}: SearchResultListProps) => {
  const listContentStyle = useArticleListContentStyle({ automaticInset: true });

  // A body hit says why it is in the list; everything else keeps the
  // catalogue's own subtitle, as the rest of the app shows it.
  const renderItem = useCallback(
    ({ item }: { item: ArticleSearchResult }): JSX.Element => (
      <ArticleRow
        article={item.article}
        secondaryText={item.bodySnippet}
        onPress={onArticlePress}
      />
    ),
    [onArticlePress],
  );

  const ListHeaderComponent = useMemo(() => {
    return (
      <View style={styles.listHeader}>
        <DictionaryShortcut onPress={onDictionaryPress} />
        {hasQuery && results.length > 0 && (
          <ThemedText type="caption" colorName="secondaryText">
            {formatTextCount(results.length)}
          </ThemedText>
        )}
        {hasQuery &&
          results.length > 0 &&
          (isBodyError ? (
            <TextLink label={STRINGS.SEARCH_TEXTS_BODY_FAILED} onPress={onRetryBody} />
          ) : (
            isBodyLoading && (
              <ThemedText type="caption" colorName="secondaryText">
                {STRINGS.SEARCH_TEXTS_BODY_LOADING}
              </ThemedText>
            )
          ))}
      </View>
    );
  }, [hasQuery, results.length, isBodyLoading, isBodyError, onRetryBody, onDictionaryPress]);

  const ListEmptyComponent = useMemo(
    () => (
      <View style={styles.emptyContainer}>
        {!hasQuery ? null : loadError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title={STRINGS.SEARCH_TEXTS_INCOMPLETE_TITLE}
            hint={loadError}
            action={{ label: STRINGS.RETRY, onPress: onRetryBody }}
          />
        ) : isBodyLoading ? (
          <LoadingState message={STRINGS.SEARCH_TEXTS_BODY_LOADING} />
        ) : (
          <EmptyState icon="search-outline" title={STRINGS.SEARCH_TEXTS_NO_RESULTS_TITLE} />
        )}
      </View>
    ),
    [hasQuery, isBodyLoading, loadError, onRetryBody],
  );

  return (
    <ThemedView useSafeArea={false} style={styles.container}>
      <FlashList<ArticleSearchResult>
        data={results}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        maintainVisibleContentPosition={DISABLED_SCROLL_ANCHORING}
        ListHeaderComponent={ListHeaderComponent}
        ListEmptyComponent={ListEmptyComponent}
        contentContainerStyle={listContentStyle}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={true}
        drawDistance={ARTICLE_LIST_DRAW_DISTANCE}
      />
    </ThemedView>
  );
};

SearchResultList.displayName = 'SearchResultList';
