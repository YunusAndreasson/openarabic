import { StyleSheet, View } from 'react-native';

import { ReaderPressable } from '@/components/article/ReaderPressable';
import { ThemedText } from '@/components/primitives/ThemedText';
import { getArabicTextStyle, LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useAppSelector } from '@/store/hooks';
import { selectArabicFont, selectArabicFontSize } from '@/store/settingsSlice';
import type { SentenceWord } from '@/types/vocabulary.types';
import { fillTemplate } from '@/utils/fillTemplate';

interface SentenceEnglishProps {
  english: string;
  /** The words to explain, in reading order */
  notes: readonly SentenceWord[];
  number: number;
  isShown: boolean;
  onToggle: () => void;
  onNotePress?: (word: SentenceWord) => void;
}

/**
 * What stands under a sentence whose translation is put away: notes on the words its
 * reader has not learned, from the right as the sentence runs, and at the left, where
 * an Arabic line ends, the way to its English.
 *
 * The button is there on a sentence without notes too. It is the promise that makes
 * reading without a translation safe to try.
 */
export function SentenceEnglish({
  english,
  notes,
  number,
  isShown,
  onToggle,
  onNotePress,
}: SentenceEnglishProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {english ? (
          <ReaderPressable
            accessibilityLabel={fillTemplate(
              isShown ? STRINGS.HIDE_ENGLISH_LABEL : STRINGS.SHOW_ENGLISH_LABEL,
              { number },
            )}
            accessibilityRole="button"
            accessibilityState={{ expanded: isShown }}
            style={styles.button}
            onPress={onToggle}
          >
            <ThemedText colorName="subtleLabelText" type="label">
              {isShown ? STRINGS.HIDE_ENGLISH : STRINGS.SHOW_ENGLISH}
            </ThemedText>
          </ReaderPressable>
        ) : null}
        <View style={styles.notes}>
          {notes.map(word => (
            <WordNote key={word.id} word={word} onPress={onNotePress} />
          ))}
        </View>
      </View>
      {isShown && (
        <ThemedText accessibilityLiveRegion="polite" colorName="englishText" style={styles.english}>
          {english}
        </ThemedText>
      )}
    </View>
  );
}

function WordNote({
  word,
  onPress,
}: {
  word: SentenceWord;
  onPress?: (word: SentenceWord) => void;
}) {
  const font = useAppSelector(selectArabicFont);
  const readingSize = useAppSelector(selectArabicFontSize);
  const size = Math.round(readingSize * NOTE_SCALE);

  return (
    <ReaderPressable
      accessibilityHint={STRINGS.WORD_NOTE_HINT}
      accessibilityLabel={fillTemplate(STRINGS.WORD_NOTE_LABEL, {
        arabic: word.word_form,
        english: word.english,
      })}
      accessibilityRole="button"
      style={styles.note}
      onPress={() => onPress?.(word)}
    >
      <ThemedText
        colorName="secondaryText"
        style={getArabicTextStyle(size, { lineHeight: Math.round(size * 1.9) }, font)}
        type="arabic"
      >
        {word.word_form}
      </ThemedText>
      <ThemedText colorName="textTertiary" style={styles.gloss} type="summary">
        {word.english}
      </ThemedText>
    </ReaderPressable>
  );
}

/** A note is read after the sentence, so it is set smaller than it. */
const NOTE_SCALE = 0.68;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  row: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  button: {
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET.SMALL,
    minWidth: MIN_TOUCH_TARGET.MEDIUM,
  },
  notes: {
    columnGap: LAYOUT.SPACING.LARGE,
    flex: 1,
    // From the right, as the sentence runs.
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
  },
  note: {
    alignItems: 'center',
    columnGap: LAYOUT.SPACING.SMALL,
    flexDirection: 'row-reverse',
    maxWidth: '100%',
    minHeight: MIN_TOUCH_TARGET.SMALL,
  },
  gloss: { flexShrink: 1 },
  english: { paddingTop: LAYOUT.SPACING.TINY },
});
