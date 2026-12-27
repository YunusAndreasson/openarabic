import type { FlashListRef, ViewToken } from '@shopify/flash-list';
import { FlashList } from '@shopify/flash-list';
import { memo, type ReactElement, type RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadingState } from '@/components/common/LoadingState';
import { ThemedText } from '@/components/primitives/ThemedText';
import { HeaderScrim } from '@/components/article/HeaderScrim';
import { ReaderCover } from '@/components/article/ReaderCover';
import { RelatedArticlesSection } from '@/components/article/RelatedArticlesSection';
import { SCROLL_EVENT_THROTTLE, TIMING_CONFIG, fadeInStyle } from '@/constants/animation';
import { LAYOUT, READING_COLUMN_WIDTH, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { useCoverArrival } from '@/hooks/articles/useCoverArrival';
import { useArticleScrollHandler } from '@/hooks/articles/useArticleScrollHandler';
import { useMiniPlayerOverlap } from '@/hooks/audio/useMiniPlayerClearance';
import type { Article } from '@/types/articles.types';
import type { Tables } from '@/types/database.types';
import type { ThemeColors } from '@/types/ui/theme.types';
import { readerCoverLayout } from '@/utils/readerCover';
import { STRINGS } from '@/constants/strings';
import { getArticleMetadata } from '@/utils/stringUtils';
import { fillTemplate } from '@/utils/fillTemplate';

// Animated version of FlashList for UI-thread scroll handling
const AnimatedFlashList = Animated.createAnimatedComponent(FlashList<Tables<'article_sentences'>>);

// Mount fade-in — CSS @keyframes, module-level so no per-render allocation
const MOUNT_FADE_IN_STYLE = fadeInStyle(TIMING_CONFIG.FAST.duration, 'forwards');

/** How far along its way the photograph is when the words start to show. */
const WORDS_FOLLOW_AT = 0.95;

// Comfortable reading space constant
const COMFORTABLE_READING_SPACE = MIN_TOUCH_TARGET.MEDIUM;

// FlashList requires a referentially stable viewabilityConfig
const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 15, // Only count items near top (15% visible)
  minimumViewTime: 0, // Immediate updates for accurate scrubber tracking
  waitForInteraction: false, // Update during scroll for real-time sync
};

// Static styles for better performance
const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  listContainer: {
    flex: 1,
    position: 'relative',
  },
  intro: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.LARGE,
    gap: LAYOUT.SPACING.SMALL,
    // The first sentence brings the rest of the gap with it.
    paddingBottom: LAYOUT.SPACING.SMALL,
  },
  credit: {
    gap: LAYOUT.SPACING.TINY,
  },
  summary: {
    marginTop: LAYOUT.SPACING.SMALL,
  },
});

// Static key extractor for better performance
const sentenceKeyExtractor = (item: Tables<'article_sentences'>) => item.id.toString();

interface ArticleContentProps {
  article: Article;
  /** Where its cover was tapped (`writeCoverFrame`), to open from there */
  coverFrom: string | undefined;
  /** Empty while they are on their way */
  sortedSentences: Tables<'article_sentences'>[];
  renderSentenceItem: ({
    item,
    index,
  }: {
    item: Tables<'article_sentences'>;
    index: number;
  }) => ReactElement | null;
  handleScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  handleViewableItemsChanged: (info: { viewableItems: ViewToken<unknown>[] }) => void;
  handleScrollEnd: () => void;
  colors: ThemeColors;
  scrollViewRef: RefObject<FlashListRef<Tables<'article_sentences'>> | null>;
  // FlashList ready callback for scroll-to-position
  onFlashListLoad: () => void;
  selectedRootIds: ReadonlySet<number>;
}

const ArticleContentInternal = function ArticleContent({
  article,
  coverFrom,
  sortedSentences,
  renderSentenceItem,
  handleScroll,
  handleViewableItemsChanged,
  handleScrollEnd,
  colors,
  scrollViewRef,
  onFlashListLoad,
  selectedRootIds,
}: ArticleContentProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  // React Compiler auto-memoizes
  const { width: windowWidth, crowded } = useTextLayout();
  const { height: windowHeight } = useWindowDimensions();
  const cover = readerCoverLayout(insets.top, windowWidth);

  // High-performance scroll handler - runs on UI thread (no cross-thread calls)
  const { scrollY, onScrollAnimated } = useArticleScrollHandler();

  // The photograph travels from where it was tapped, and the words follow it in.
  const coverArrival = useCoverArrival(coverFrom);
  const { from, arrival } = coverArrival;
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(arrival.get(), [WORDS_FOLLOW_AT, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const headerComponent = (
    <View style={styles.intro}>
      <ThemedText
        accessibilityRole="header"
        type={crowded ? 'heading2' : 'heading1'}
        textBreakStrategy="balanced"
        align="left"
      >
        {article.title}
      </ThemedText>
      <View style={styles.credit}>
        <ThemedText type="label" colorName="secondaryText">
          {getArticleMetadata(article)}
        </ThemedText>
        {article.book && (
          <ThemedText type="caption">
            {fillTemplate(STRINGS.SOURCE_BOOK, { book: article.book })}
          </ThemedText>
        )}
      </View>
      {article.summary && (
        <ThemedText colorName="secondaryText" style={styles.summary}>
          {article.summary}
        </ThemedText>
      )}
    </View>
  );

  // React Compiler auto-memoizes
  const footerComponent = <RelatedArticlesSection article={article} />;

  // The reader hosts its own MiniPlayer (app/article/[id].tsx), floating at
  // `insets.bottom + SMALL` and at least 112pt tall. With only the reading space
  // below the list, the end of every article — the last related card, or with
  // none the last Arabic line — sat under the player for as long as anything
  // played. Not `useMiniPlayerClearance`, which is for tab screens and drops the
  // Android inset the tab bar owns: a modal has no tab bar, so the full inset is
  // added here and only the player's own overlap comes from the hook.
  const miniPlayerClearance = useMiniPlayerOverlap();

  // React Compiler auto-memoizes
  const contentContainerStyle = {
    paddingTop: cover.bottom,
    paddingHorizontal: Math.max(0, (windowWidth - READING_COLUMN_WIDTH) / 2),
    paddingBottom: insets.bottom + miniPlayerClearance + COMFORTABLE_READING_SPACE,
  };

  // React Compiler auto-memoizes
  const listContainerStyle = [styles.listContainer, { backgroundColor: colors.background }];

  return (
    <View style={styles.content}>
      <Animated.View style={[styles.flexOne, !reducedMotion && !from && MOUNT_FADE_IN_STYLE]}>
        <View style={listContainerStyle}>
          {/* Behind the list, whose own page slides over it */}
          <ReaderCover
            imageUrl={article.image_url}
            colors={colors}
            layout={cover}
            scrollY={scrollY}
            coverArrival={coverArrival}
          />
          <Animated.View style={[styles.flexOne, wordsStyle]}>
            {sortedSentences.length > 0 ? (
              <AnimatedFlashList
                ref={scrollViewRef}
                data={sortedSentences}
                renderItem={renderSentenceItem}
                keyExtractor={sentenceKeyExtractor}
                // A sentence's canvas is blank until its first frame, so draw it
                // a screen before it is read.
                drawDistance={windowHeight}
                contentContainerStyle={contentContainerStyle}
                ListHeaderComponent={headerComponent}
                ListFooterComponent={footerComponent}
                onScroll={onScrollAnimated}
                // Closes the tooltip once per drag, not on every scroll event
                onScrollBeginDrag={handleScroll}
                onViewableItemsChanged={handleViewableItemsChanged}
                // A slow drag ends without momentum
                onScrollEndDrag={handleScrollEnd}
                onMomentumScrollEnd={handleScrollEnd}
                viewabilityConfig={VIEWABILITY_CONFIG}
                scrollEventThrottle={SCROLL_EVENT_THROTTLE}
                showsVerticalScrollIndicator={true}
                alwaysBounceVertical={true}
                bounces={true}
                overScrollMode="always"
                extraData={selectedRootIds}
                onLoad={onFlashListLoad}
              />
            ) : (
              <View style={[styles.flexOne, contentContainerStyle]}>
                {headerComponent}
                <LoadingState />
              </View>
            )}
          </Animated.View>
        </View>
      </Animated.View>

      <HeaderScrim colors={colors} scrollY={scrollY} pageTop={cover.bottom} />

      {/* The floating controls this scrim sits under are drawn by
          the reader screen (app/article/[id].tsx), above this whole view. */}
    </View>
  );
};

ArticleContentInternal.displayName = 'ArticleContent';

export const ArticleContent = memo(ArticleContentInternal);
