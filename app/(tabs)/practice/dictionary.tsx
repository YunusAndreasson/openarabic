import { useQuery } from '@tanstack/react-query';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import type { JSX } from 'react';
import type { SearchBarCommands } from 'react-native-screens';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/primitives/ThemedText';
import { ThemedView } from '@/components/primitives/ThemedView';
import { ScreenStateHandler } from '@/components/common/ScreenStateHandler';
import { ListSeparator } from '@/components/common';
import {
  DictionaryEmptyState,
  DictionarySortBar,
  DictionaryWordRow,
  SCOPE_LABELS,
} from '@/components/practice';
import { SettingsPicker, TextLink } from '@/components/ui';
import { HeaderSearchBar } from '@/components/ui/HeaderSearchBar';
import type { SettingsPickerOption } from '@/components/ui/SettingsPicker';
import { LAYOUT } from '@/constants/layout';
import { firstLoadError } from '@/utils/firstLoadError';
import { fsrsQueries, gated } from '@/constants/queries';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useStudyWordMutations } from '@/hooks/articles/useStudyWordMutations';
import { useAuth } from '@/hooks/auth/useAuth';
import { useColors } from '@/hooks/theme/useColors';
import { usePracticeClock } from '@/hooks/vocabulary/useFSRSQueries';
import { useDictionaryList, useResetWordProgress } from '@/hooks/vocabulary';
import { isDictionaryScope, isNarrowScope } from '@/hooks/vocabulary/useDictionaryList';
import type { DictionaryScope, PickerScope } from '@/hooks/vocabulary/useDictionaryList';
import { useRootEnrichmentPrefetch } from '@/hooks/vocabulary/useRootEnrichmentPrefetch';
import { simpleAudioService } from '@/services/audioPlayer';
import type { StudyWord } from '@/types/vocabulary.types';
import { getPracticeWordRoute } from '@/utils/routeBuilders';
import { formatWordCount } from '@/utils/wordCountText';

/** What an empty scope says. `all` is unreachable here — it has its own CTA state. */
const SCOPE_EMPTY_MESSAGES: Record<Exclude<DictionaryScope, 'all'>, string> = {
  due: STRINGS.SCOPE_EMPTY_DUE,
  struggling: STRINGS.SCOPE_EMPTY_STRUGGLING,
  mastered: STRINGS.SCOPE_EMPTY_MASTERED,
  // Only reachable by searching inside a band: neither sheet makes an empty
  // band pressable, so there is no way to arrive at one of these cold.
  'horizon-days': STRINGS.SCOPE_EMPTY_HORIZON,
  'horizon-weeks': STRINGS.SCOPE_EMPTY_HORIZON,
  'horizon-months': STRINGS.SCOPE_EMPTY_HORIZON,
  'horizon-year': STRINGS.SCOPE_EMPTY_HORIZON,
  'horizon-none': STRINGS.SCOPE_EMPTY_HORIZON_NONE,
  'depth-deep': STRINGS.SCOPE_EMPTY_DEPTH,
  'depth-solid': STRINGS.SCOPE_EMPTY_DEPTH,
  'depth-few': STRINGS.SCOPE_EMPTY_DEPTH,
  'depth-once': STRINGS.SCOPE_EMPTY_DEPTH,
  'depth-none': STRINGS.SCOPE_EMPTY_DEPTH_NONE,
};

// Keep the next screens ready for a fling. Newly mounted rows need to be
// opaque immediately, including when the recycler grows its pool mid-scroll.
const DICTIONARY_BUFFER_SCREENS = 2;
const SEARCH_DELAY_MS = 120;

// Search and sorting replace the visible collection. Retaining a recycled
// item's position can jump past the header when an empty search is cleared.
const DISABLED_SCROLL_ANCHORING = { disabled: true };
const keyExtractor = (word: StudyWord) => String(word.root_id);

export default function DictionaryScreen(): JSX.Element {
  const { user } = useAuth();
  // A sheet can reopen this route with a different filter. Reset the list
  // only when the requested scope changes, preserving it on Back from a word.
  const { scope } = useLocalSearchParams<{ scope?: string }>();
  const initialScope = scope && isDictionaryScope(scope) ? scope : 'all';
  return user ? (
    <SavedWords key={initialScope} userId={user.id} initialScope={initialScope} />
  ) : (
    <Redirect href={ROUTE_PATHS.DICTIONARY} />
  );
}

function SavedWords({
  userId,
  initialScope,
}: {
  userId: string;
  initialScope: DictionaryScope;
}): JSX.Element {
  const router = useRouter();
  const searchBarRef = useRef<SearchBarCommands>(null);
  const prefetchRootEnrichment = useRootEnrichmentPrefetch();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // Preconfigure audio session on mount for instant audio playback. A command
  // only, so it goes to the service: the player hook would subscribe this
  // screen to playback status it never reads.
  useEffect(() => {
    simpleAudioService.preconfigureAudioSession().catch(() => {
      // Silent fail - audio will try to configure on first play
    });
  }, []);

  const query = useQuery(gated(fsrsQueries.all, userId));
  const studyWords = query.data;
  const now = usePracticeClock(userId, studyWords);
  const loadError = firstLoadError(query, STRINGS.FAILED_TO_LOAD_PRACTICE_DATA);

  // No refetch callback needed - mutation's onSuccess handles invalidation
  const { handleRootPress } = useStudyWordMutations();
  const { confirmReset } = useResetWordProgress();

  const {
    words,
    scopedWords,
    totalCount,
    sortField,
    sortDirection,
    listSortField,
    selectSortField,
    searchQuery,
    setSearchQuery,
    scope,
    setScope,
    scopeCounts,
  } = useDictionaryList({ studyWords: studyWords || [], initialScope, now });

  // The native search field owns the text. Collapse a burst of keystrokes
  // before replacing the list, and always clear immediately on cancel.
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const cancelSearch = () => clearTimeout(searchTimer.current);
    return cancelSearch;
  }, []);
  const handleSearch = (text: string) => {
    clearTimeout(searchTimer.current);
    if (!text) setSearchQuery('');
    else searchTimer.current = setTimeout(() => setSearchQuery(text), SEARCH_DELAY_MS);
  };

  // Android's native search field can open halfway down the dictionary.
  // Keep the underlying rows mounted while searching. Clearing a narrow
  // result otherwise remounts every buffered swipe gesture in one frame.
  const listRef = useRef<FlashListRef<StudyWord>>(null);
  const showSearchResults = Platform.OS === 'android' && !!searchQuery.trim();
  useEffect(() => {
    if (showSearchResults) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [showSearchResults]);

  const [isScopePickerVisible, setScopePickerVisible] = useState(false);

  const openRowRef = useRef<(() => void) | null>(null);
  const closeOpenRow = useCallback(() => openRowRef.current?.(), []);
  useEffect(closeOpenRow, [closeOpenRow, scope, searchQuery, sortDirection, sortField]);

  // No jump to the top on re-sort any more.
  //
  // That call was written when the sort bar was pinned above the list and could
  // be tapped from anywhere in it, where re-sorting really did strand you
  // mid-list. The bar now rides inside the list, so it is only reachable from
  // the top and there is nothing to jump back from.
  //
  // Keeping it was actively wrong on iOS. This screen's search bar makes UIKit
  // lay the content out under the bars and compensate through the scroll view's
  // inset, so the list's RESTING offset is negative — `-adjustedContentInset.top`
  // — and `offset: 0` is that far BELOW the top. Tapping a heading slid the whole
  // table up and hid the header and first row behind the navigation bar. Android
  // has no such inset, so offset 0 was already the top and it never showed there.
  //
  // `scrollToTop()` is not a fix: FlashList implements it as
  // `scrollToOffset({ offset: 0 })`, the identical call.
  const handleSelectField = selectSortField;

  const hasWords = words.length > 0;

  // Typed to the picker's own four, not to every scope: a horizon band cannot be
  // chosen here, and the type is what keeps that true as scopes are added.
  const scopeOptions = useMemo<SettingsPickerOption<PickerScope>[]>(
    () => [
      {
        id: 'all',
        title: SCOPE_LABELS.all,
        subtitle: formatWordCount(scopeCounts.all),
        icon: 'book-outline',
      },
      {
        id: 'due',
        title: SCOPE_LABELS.due,
        subtitle: formatWordCount(scopeCounts.due),
        icon: 'time-outline',
      },
      {
        id: 'struggling',
        title: SCOPE_LABELS.struggling,
        subtitle: formatWordCount(scopeCounts.struggling),
        icon: 'alert-circle-outline',
      },
      {
        id: 'mastered',
        title: SCOPE_LABELS.mastered,
        subtitle: formatWordCount(scopeCounts.mastered),
        icon: 'checkmark-circle-outline',
      },
    ],
    // Counts sit in the subtitles so an empty scope is visible BEFORE you pick
    // it — otherwise choosing "Struggling" on a good week costs two taps to
    // land on an empty list and back out again.
    [scopeCounts],
  );

  const handleOpenScopePicker = useCallback(() => setScopePickerVisible(true), []);
  const handleCloseScopePicker = useCallback(() => setScopePickerVisible(false), []);

  const handleSelectScope = useCallback(
    (nextScope: PickerScope) => {
      setScope(nextScope);
      setScopePickerVisible(false);
      // Dropped the jump to the top here for the same two reasons as the sort
      // handler above: the control that opens this picker rides in the list
      // header, so you are already at the top, and `offset: 0` is not the top on
      // iOS. This one passed `animated: false`, so the table snapped upward
      // instantly rather than gliding.
    },
    [setScope],
  );

  const handleShowAllWords = useCallback(() => handleSelectScope('all'), [handleSelectScope]);

  const contentContainerStyle = useMemo(
    () => ({
      paddingBottom: insets.bottom + LAYOUT.SPACING.XLARGE,
      ...(!hasWords ? { flexGrow: 1 } : {}),
    }),
    [hasWords, insets.bottom],
  );

  const handleWordPress = useCallback(
    (word: StudyWord) => {
      searchBarRef.current?.blur();
      closeOpenRow();
      // Warm the root explanation before the push, not after the screen mounts:
      // it renders directly under the hero there.
      prefetchRootEnrichment(word.root_id);
      router.push(getPracticeWordRoute(word.root_id));
    },
    [closeOpenRow, prefetchRootEnrichment, router],
  );

  const handleResetProgress = useCallback(
    (word: StudyWord) => {
      confirmReset(word.root_id);
    },
    [confirmReset],
  );

  const renderItem = useCallback(
    (props: { item: StudyWord }) => (
      <DictionaryWordRow
        word={props.item}
        openRowRef={openRowRef}
        sortField={listSortField}
        nowMs={now}
        onPress={handleWordPress}
        // Explicit intent: a delete must never flip into a re-add when the
        // cached study list is stale. A failure is reported once, by the
        // mutation's own onError.
        onRemove={word => void handleRootPress(word.root_id, 'remove')}
        onResetProgress={handleResetProgress}
      />
    ),
    [listSortField, now, handleWordPress, handleRootPress, handleResetProgress],
  );

  // A hairline rule, not a gap: the rows are flat, so the line is what
  // separates them.
  const renderSeparator = useCallback(
    () => <ListSeparator height={StyleSheet.hairlineWidth} color={colors.border} />,
    [colors.border],
  );

  /**
   * The sort bar rides INSIDE the list, not pinned above it.
   *
   * It was pinned deliberately — how the list is sorted is system status, and as
   * a scrolling header it leaves the screen on the first flick, taking the only
   * way to change the sort with it. But this screen has a header search bar
   * (`HeaderSearchBar`), and on iOS that becomes a UISearchController living in
   * the navigation bar. In that configuration UIKit lays the screen's content out
   * from the top of the window, UNDER the bars, and expects the scroll view to
   * compensate — which is what `contentInsetAdjustmentBehavior="automatic"` below
   * does. That inset reaches the scroll view and nothing else, so a pinned
   * sibling renders behind the search bar and is invisible on iOS while the rows
   * beneath it land correctly. Android lays its toolbar out above the content, so
   * it never showed the bug.
   *
   * FlashList v2's `stickyHeaderIndices` maps over `data` and renders through
   * `renderItem`, so it cannot stick a ListHeaderComponent — keeping the bar
   * pinned would mean injecting a sentinel row into `data`, which also disables
   * `ListEmptyComponent` (the list would never be empty). Not worth it for a
   * layout bug; re-pinning wants a proper header-height offset instead.
   */
  /*
   * No growth tile above the bar any more. A "Words in practice" card with a
   * 30-day line used to lead this header: a series built from `created_at` that
   * carried no FSRS data and could only rise, so its shape was known before it
   * was drawn — and it stayed on screen describing all of the learner's words
   * above a list narrowed to a band of twelve. The count it led with is the
   * sort bar's own, which counts the rows below it.
   */
  const ListHeaderComponent = useMemo(
    () =>
      totalCount > 0 ? (
        <DictionarySortBar
          scope={scope}
          sortField={sortField}
          sortDirection={sortDirection}
          onPressScope={handleOpenScopePicker}
          onClearScope={handleShowAllWords}
          onSelectField={handleSelectField}
          wordCount={words.length}
        />
      ) : null,
    [
      totalCount,
      scope,
      sortField,
      sortDirection,
      handleOpenScopePicker,
      handleShowAllWords,
      handleSelectField,
      words.length,
    ],
  );

  const ListEmptyComponent = useMemo(() => {
    if (hasWords) return null;
    // A fruitless search gets a quiet notice; a truly empty dictionary gets
    // the full call-to-action empty state.
    if (searchQuery.trim()) {
      return (
        <View style={styles.searchEmptyContainer}>
          <ThemedText type="body" colorName="secondaryText" align="center">
            {STRINGS.NO_WORDS_MATCH_SEARCH}
          </ThemedText>
        </View>
      );
    }
    // An empty scope is usually good news, so it says what it found rather than
    // "no results" — and it carries the way back, because the learner narrowed
    // the list from a control that is now off screen above the fold.
    if (scope !== 'all') {
      return (
        <View style={styles.searchEmptyContainer}>
          <ThemedText type="body" colorName="secondaryText" align="center">
            {SCOPE_EMPTY_MESSAGES[scope]}
          </ThemedText>
          <TextLink
            label={STRINGS.SHOW_ALL_WORDS}
            style={styles.scopeEscape}
            onPress={handleShowAllWords}
          />
        </View>
      );
    }
    return <DictionaryEmptyState />;
  }, [hasWords, searchQuery, scope, handleShowAllWords]);

  const listProps = {
    onScrollBeginDrag: closeOpenRow,
    maintainVisibleContentPosition: DISABLED_SCROLL_ANCHORING,
    renderItem,
    keyExtractor,
    ListHeaderComponent,
    ListEmptyComponent,
    ItemSeparatorComponent: renderSeparator,
    contentContainerStyle,
    contentInsetAdjustmentBehavior: 'automatic',
    keyboardDismissMode: 'on-drag',
    keyboardShouldPersistTaps: 'handled',
    showsVerticalScrollIndicator: true,
    drawDistance: height * DICTIONARY_BUFFER_SCREENS,
    maxItemsInRecyclePool: 40,
  } as const;

  return (
    <ThemedView
      includeBottomInset={false}
      safeAreaEdges={['left', 'right']}
      style={styles.container}
    >
      <HeaderSearchBar
        ref={searchBarRef}
        placeholder={STRINGS.SEARCH_WORDS}
        onQueryChange={handleSearch}
      />
      <ScreenStateHandler
        isLoading={query.isLoading}
        isError={!!loadError}
        errorMessage={loadError ?? STRINGS.FAILED_TO_LOAD_PRACTICE_DATA}
        onRetry={() => void query.refetch()}
      >
        <View style={styles.contentContainer}>
          <View style={showSearchResults ? styles.hiddenList : styles.list}>
            <FlashList
              {...listProps}
              ref={listRef}
              testID={showSearchResults ? undefined : 'dictionary-word-list'}
              data={showSearchResults ? scopedWords : words}
            />
          </View>
          {showSearchResults && (
            <FlashList {...listProps} testID="dictionary-word-list" data={words} />
          )}
        </View>
      </ScreenStateHandler>

      <SettingsPicker
        isVisible={isScopePickerVisible}
        options={scopeOptions}
        // A horizon band is not one of these four, so under one there is no
        // selection to show. Unreachable in practice — the control that opens
        // this picker clears the band instead while one is active.
        selectedValue={isNarrowScope(scope) ? undefined : scope}
        title={STRINGS.SCOPE_PICKER_TITLE}
        onClose={handleCloseScopePicker}
        onSelect={handleSelectScope}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: LAYOUT.COMMON_STYLES.CONTAINER,
  list: { flex: 1 },
  hiddenList: { display: 'none' },
  contentContainer: {
    ...LAYOUT.COMMON_STYLES.CONTENT_CONTAINER,
    flex: 1,
  },
  searchEmptyContainer: {
    paddingTop: LAYOUT.SPACING.XXLARGE,
    alignItems: 'center',
  },
  scopeEscape: {
    marginTop: LAYOUT.SPACING.MEDIUM,
  },
});
