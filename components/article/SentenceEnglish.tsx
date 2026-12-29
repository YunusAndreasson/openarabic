import { StyleSheet, useWindowDimensions, View, type TextStyle } from 'react-native';

import { ReaderPressable } from '@/components/article/ReaderPressable';
import { ThemedText } from '@/components/primitives/ThemedText';
import {
  getArabicTextStyle,
  LAYOUT,
  LINE_HEIGHT_MULTIPLIERS,
  MIN_TOUCH_TARGET,
} from '@/constants/layout';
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
 * reader has not learned, from the right as the sentence runs, and after them, at the
 * left where an Arabic line ends, the way to its English.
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
  const { fontScale } = useWindowDimensions();
  const font = useAppSelector(selectArabicFont);
  const size = Math.round(useAppSelector(selectArabicFontSize) * NOTE_SCALE);
  // The full reading line, so no face has its marks cut on Android, and the extra given
  // back as margin: two rows of notes read as one.
  const lineHeight = Math.round(size * LINE_HEIGHT_MULTIPLIERS.ARABIC);
  const spare = Math.round((lineHeight - size * NOTE_ROW_HEIGHT) / 2);
  const arabicStyle = getArabicTextStyle(
    size,
    { lineHeight, marginVertical: -spare, paddingVertical: 0 },
    font,
  );

  return (
    <View style={styles.container}>
      <View style={styles.notes}>
        {notes.map(word => (
          <WordNote key={word.id} arabicStyle={arabicStyle} word={word} onPress={onNotePress} />
        ))}
        {english ? (
          <ReaderPressable
            accessibilityLabel={fillTemplate(
              isShown ? STRINGS.HIDE_ENGLISH_LABEL : STRINGS.SHOW_ENGLISH_LABEL,
              { number },
            )}
            accessibilityRole="button"
            accessibilityState={{ expanded: isShown }}
            hitSlop={LAYOUT.HIT_SLOP.SMALL}
            // As tall as a note, so that it stands level with the last row of them.
            style={[styles.button, { minHeight: lineHeight * fontScale - spare * 2 }]}
            onPress={onToggle}
          >
            <ThemedText colorName="subtleLabelText" type="label">
              {isShown ? STRINGS.HIDE_ENGLISH : STRINGS.SHOW_ENGLISH}
            </ThemedText>
          </ReaderPressable>
        ) : null}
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
  arabicStyle,
  onPress,
}: {
  word: SentenceWord;
  arabicStyle: TextStyle;
  onPress?: (word: SentenceWord) => void;
}) {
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
      <ThemedText colorName="secondaryText" style={arabicStyle} type="arabic">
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
/** From one row of notes to the next, in sizes of their Arabic. */
const NOTE_ROW_HEIGHT = 1.7;

const styles = StyleSheet.create({
  container: {
    // The notes belong to the sentence above them, so the space goes below.
    marginTop: -LAYOUT.SPACING.SMALL,
    paddingBottom: LAYOUT.SPACING.MEDIUM,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  button: {
    justifyContent: 'center',
    // At the far left of the row it lands on, after the last note.
    marginRight: 'auto',
    minWidth: MIN_TOUCH_TARGET.MEDIUM,
  },
  notes: {
    columnGap: LAYOUT.SPACING.LARGE,
    // From the right, as the sentence runs.
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
  },
  note: {
    alignItems: 'center',
    columnGap: LAYOUT.SPACING.SMALL,
    flexDirection: 'row-reverse',
    maxWidth: '100%',
  },
  gloss: { flexShrink: 1 },
  english: { paddingTop: LAYOUT.SPACING.TINY },
});
