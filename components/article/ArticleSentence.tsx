import { memo, useMemo } from 'react';
import type { LayoutRectangle, StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { SkiaSentenceWords } from '@/components/article/SkiaSentenceWords';
import { FONTS } from '@/constants/fonts';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import type { RootId } from '@/types/branded.types';
import type { ThemeColors } from '@/types/ui/theme.types';
import type { SentenceWord } from '@/types/vocabulary.types';

export interface ArticleSentenceProps {
  sentence: {
    id: string | number;
    english: string;
    arabic: string;
  };
  words: SentenceWord[];
  onWordPress?: (word: SentenceWord, layout?: LayoutRectangle) => void;
  /** Long-press: instant save to practice (toggle) */
  onWordLongPress?: (word: SentenceWord, layout?: LayoutRectangle) => void;
  colors: ThemeColors;
  containerStyle?: StyleProp<ViewStyle>;
  /** Pulse the marker under the first word, for a reader who has not tapped one yet */
  highlightFirstWord?: boolean;
  /** SharedValue tracking the active word ID — dims that word without re-rendering other sentences */
  activeWordIdSV?: SharedValue<string | number | null>;
  /** Root ID to highlight as target word (used in dictionary sentence examples) */
  highlightRootId?: RootId | null;
  /** How wide the sentence will be, where the page knows: its words then need no measuring first. */
  width?: number;
  /** Screen-level selection snapshot; avoids per-word query subscriptions. */
  selectedRootIds?: ReadonlySet<number>;
}

/**
 * A selected-root set is shared by the whole reader and gets a new identity
 * whenever one word is saved. Only invalidate this sentence when membership
 * changed for one of the roots it actually renders.
 */
export const areArticleSentencePropsEqual = (
  previous: ArticleSentenceProps,
  next: ArticleSentenceProps,
): boolean => {
  if (
    previous.sentence !== next.sentence ||
    previous.words !== next.words ||
    previous.onWordPress !== next.onWordPress ||
    previous.onWordLongPress !== next.onWordLongPress ||
    previous.colors !== next.colors ||
    previous.containerStyle !== next.containerStyle ||
    previous.highlightFirstWord !== next.highlightFirstWord ||
    previous.activeWordIdSV !== next.activeWordIdSV ||
    previous.highlightRootId !== next.highlightRootId ||
    previous.width !== next.width
  ) {
    return false;
  }

  const previousSelectedRootIds = previous.selectedRootIds;
  const nextSelectedRootIds = next.selectedRootIds;

  if (previousSelectedRootIds === nextSelectedRootIds) {
    return true;
  }

  if (previousSelectedRootIds === undefined || nextSelectedRootIds === undefined) {
    return false;
  }

  return previous.words.every(
    word => previousSelectedRootIds.has(word.root_id) === nextSelectedRootIds.has(word.root_id),
  );
};

const ArticleSentenceInternal = function ArticleSentence({
  sentence,
  words,
  onWordPress,
  onWordLongPress,
  colors: propColors,
  containerStyle,
  highlightFirstWord = false,
  activeWordIdSV,
  highlightRootId,
  width,
  selectedRootIds,
}: ArticleSentenceProps) {
  const defaultColors = useColors();
  const colors = propColors || defaultColors;

  // Memoize English text style to prevent recreation
  const englishTextStyle = useMemo(
    () => ({
      ...styles.englishText,
      fontSize: LAYOUT.TYPOGRAPHY.SCALE.MEDIUM,
      color: colors.englishText,
      lineHeight: LAYOUT.TYPOGRAPHY.SCALE.MEDIUM * LINE_HEIGHT_MULTIPLIERS.LOOSE,
    }),
    [colors.englishText],
  );

  return (
    <View style={[styles.container, containerStyle]}>
      {sentence.english && <ThemedText style={englishTextStyle}>{sentence.english}</ThemedText>}

      {(words.length > 0 || sentence.arabic) && (
        <View style={styles.arabic}>
          <SkiaSentenceWords
            words={words}
            arabic={sentence.arabic}
            onWordPress={onWordPress}
            onWordLongPress={onWordLongPress}
            highlightFirstWord={highlightFirstWord}
            activeWordIdSV={activeWordIdSV}
            highlightRootId={highlightRootId}
            width={width === undefined ? undefined : width - 2 * LAYOUT.SCREEN_HORIZONTAL_PADDING}
            selectedRootIds={selectedRootIds}
          />
        </View>
      )}
    </View>
  );
};

ArticleSentenceInternal.displayName = 'ArticleSentence';

export const ArticleSentence = memo(ArticleSentenceInternal, areArticleSentencePropsEqual);

/** Between one sentence's Arabic and the next one's English. */
const PAIR_GAP = LAYOUT.SPACING.XXLARGE;

const styles = StyleSheet.create({
  // An Arabic line keeps headroom for its marks, which the first line under the
  // English reads as extra space between the two.
  arabic: { marginTop: -LAYOUT.SPACING.TINY },
  container: {
    marginVertical: 0,
    overflow: 'visible',
  },
  englishText: {
    fontFamily: FONTS.ENGLISH,
    // Over twice the gap to its own Arabic below, so a pair reads as one thing.
    paddingTop: PAIR_GAP,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
});
