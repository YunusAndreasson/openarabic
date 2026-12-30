import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ReaderPressable } from '@/components/article/ReaderPressable';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useAppDispatch } from '@/store/hooks';
import { setReaderEnglish, type ReaderEnglish } from '@/store/settingsSlice';
import { fillTemplate } from '@/utils/fillTemplate';
import type { TextNotes, WordCount } from '@/utils/wordNotes';

/** From this share of its words, a text is worth offering without its translation. */
const ENOUGH_TO_TRY = 0.15;

/**
 * How much of the text its reader already knows, before they begin.
 *
 * Where the translation still stands over every sentence, it is also the one place
 * that says it can be put away, and only to someone who knows enough words here. Taking
 * the offer puts in its place how a sentence's English comes back.
 */
export function KnownWordsLine({ mode, count }: { mode: ReaderEnglish; count: WordCount }) {
  const dispatch = useAppDispatch();
  const { known, words } = count;
  const isOffer = mode === 'full';
  const [isTaken, setIsTaken] = useState(false);
  if (known === 0 || (isOffer && known < words * ENOUGH_TO_TRY)) return null;

  return (
    <View style={styles.line}>
      <ThemedText type="caption">
        {fillTemplate(STRINGS.WORDS_KNOWN_HERE, { known, words })}
      </ThemedText>
      {isOffer && (
        <ReaderPressable
          accessibilityRole="button"
          hitSlop={LAYOUT.HIT_SLOP.MEDIUM}
          onPress={() => {
            setIsTaken(true);
            dispatch(setReaderEnglish('notes'));
          }}
        >
          <ThemedText style={styles.offer} type="label">
            {STRINGS.READ_WITH_NOTES}
          </ThemedText>
        </ReaderPressable>
      )}
      {isTaken && !isOffer && (
        <ThemedText accessibilityLiveRegion="polite" type="caption">
          {STRINGS.SENTENCE_ENGLISH_HINT}
        </ThemedText>
      )}
    </View>
  );
}

/** At the end of a text read by notes. "Had", because an earlier note may have helped. */
export function SentencesWithoutNotes({ notes }: { notes: TextNotes }) {
  if (notes.bare === 0) return null;
  return (
    <ThemedText style={styles.end} type="caption">
      {fillTemplate(STRINGS.SENTENCES_WITHOUT_NOTES, {
        bare: notes.bare,
        sentences: notes.bySentence.size,
      })}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  line: {
    alignItems: 'baseline',
    columnGap: LAYOUT.SPACING.MEDIUM,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: LAYOUT.SPACING.SMALL,
  },
  offer: { textDecorationLine: 'underline' },
  end: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.XXLARGE,
  },
});
