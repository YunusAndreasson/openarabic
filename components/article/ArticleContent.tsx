import type { FlashListRef, ViewToken } from '@shopify/flash-list';
import { FlashList } from '@shopify/flash-list';
import { memo, useState, type ReactElement, type RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadingState } from '@/components/common/LoadingState';
import { ThemedText } from '@/components/primitives/ThemedText';
import { FirstWords } from '@/components/article/FirstWords';
import { HeaderScrim } from '@/components/article/HeaderScrim';
import { KnownWordsLine, SentencesWithoutNotes } from '@/components/article/KnownWordsLine';
import { ReaderCover } from '@/components/article/ReaderCover';
import { RelatedArticlesSection } from '@/components/article/RelatedArticlesSection';
import { SCROLL_EVENT_THROTTLE, TIMING_CONFIG, fadeInStyle } from '@/constants/animation';
import { LAYOUT, READING_COLUMN_WIDTH, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { CoverArrival } from '@/hooks/articles/useCoverArrival';
import { useArticleScrollHandler } from '@/hooks/articles/useArticleScrollHandler';
import { useMiniPlayerOverlap } from '@/hooks/audio/useMiniPlayerClearance';
import type { ReaderEnglish } from '@/store/settingsSlice';
import type { Article } from '@/types/articles.types';
import type { Tables } from '@/types/database.types';
import type { ThemeColors } from '@/types/ui/theme.types';
import type { SentenceWord } from '@/types/vocabulary.types';
import { readerCoverLayout } from '@/utils/readerCover';
import { STRINGS } from '@/constants/strings';
import { getArticleMetadata } from '@/utils/stringUtils';
import { fillTemplate } from '@/utils/fillTemplate';
import type { TextNotes, WordCount } from '@/utils/wordNotes';

// Animated version of FlashList for UI-thread scroll handling
const AnimatedFlashList = Animated.createAnimatedComponent(FlashList<Tables<'article_sentences'>>);

// Mount fade-in — CSS @keyframes, module-level so no per-render allocation
const MOUNT_FADE_IN_STYLE = fadeInStyle(TIMING_CONFIG.FAST.duration, 'forwards');

const WORDS_FADE = {
  transitionProperty: 'opacity',
  transitionDuration: TIMING_CONFIG.MEDIUM.duration,
} as const;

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
  coverArrival: CoverArrival;
  /** What its reader knows of the text, once that is worked out */
  wordCount: WordCount | undefined;
  /** The words to explain in it. Absent while the translation stands over every sentence */
  textNotes: TextNotes | undefined;
  readerEnglish: ReaderEnglish;
  /**
   * Resolves to whether the word was saved. Absent without an account, or while it is not
   * known which words are new.
   */
  onSaveWord?: (word: SentenceWord) => Promise<boolean>;
  /** Empty while they, or the photograph, are on their way */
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
  coverArrival,
  wordCount,
  textNotes,
  readerEnglish,
  onSaveWord,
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

  // The words follow the photograph in, together: the title with the sentences
  // under it, or alone when those are still being fetched. Once shown they stay.
  const { hasArrived } = coverArrival;
  const [opensInPlace] = useState(hasArrived);
  const [isListLoaded, setIsListLoaded] = useState(false);
  const [areWordsShown, setAreWordsShown] = useState(hasArrived);
  if (!areWordsShown && hasArrived && (isListLoaded || sortedSentences.length === 0)) {
    setAreWordsShown(true);
  }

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
      {wordCount && <KnownWordsLine mode={readerEnglish} count={wordCount} />}
      {textNotes && onSaveWord && (
        <FirstWords
          recurring={textNotes.recurring}
          savedRootIds={selectedRootIds}
          onSaveWord={onSaveWord}
        />
      )}
    </View>
  );

  // React Compiler auto-memoizes
  const footerComponent = (
    <>
      {textNotes && readerEnglish === 'notes' && <SentencesWithoutNotes notes={textNotes} />}
      <RelatedArticlesSection article={article} />
    </>
  );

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

  return (
    <View style={styles.content}>
      <Animated.View
        style={[styles.flexOne, !reducedMotion && opensInPlace && MOUNT_FADE_IN_STYLE]}
      >
        <View style={styles.listContainer}>
          {/* Behind the list, whose own page slides over it */}
          <ReaderCover
            imageUrl={article.image_url}
            colors={colors}
            layout={cover}
            scrollY={scrollY}
            coverArrival={coverArrival}
            isTextShown={isListLoaded}
          />
          <Animated.View style={[styles.flexOne, WORDS_FADE, { opacity: areWordsShown ? 1 : 0 }]}>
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
                onLoad={() => {
                  setIsListLoaded(true);
                  onFlashListLoad();
                }}
              />
            ) : (
              <View style={[styles.flexOne, contentContainerStyle]}>
                {headerComponent}
                {hasArrived && <LoadingState />}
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
