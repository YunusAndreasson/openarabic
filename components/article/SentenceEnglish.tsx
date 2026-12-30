import { StyleSheet, useWindowDimensions, View, type TextStyle } from 'react-native';

import { ReaderPressable } from '@/components/article/ReaderPressable';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui';
import {
  getArabicTextStyle,
  LAYOUT,
  LINE_HEIGHT_MULTIPLIERS,
  MIN_TOUCH_TARGET,
} from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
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
 * The arrow has a column of its own, so it never takes a row after the notes. It is
 * there on a sentence without notes too: the promise that makes reading without a
 * translation safe to try.
 */
export function SentenceEnglish({
  english,
  notes,
  number,
  isShown,
  onToggle,
  onNotePress,
}: SentenceEnglishProps) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const font = useAppSelector(selectArabicFont);
  const size = Math.round(useAppSelector(selectArabicFontSize) * NOTE_SCALE);
  // The full reading line, so no face has its marks cut on Android, and the extra given
  // back as margin: two rows of notes read as one.
  const lineHeight = Math.round(size * LINE_HEIGHT_MULTIPLIERS.ARABIC);
  const spare = Math.round((lineHeight - size * NOTE_ROW_HEIGHT) / 2);
  // The arrow stands level with the last row of notes. What its target needs above and
  // below that row comes out of the space around them.
  const rowHeight = lineHeight * fontScale - spare * 2;
  const reach = Math.max(0, (MIN_TOUCH_TARGET.MEDIUM - rowHeight) / 2);
  // An arrow alone needs less room than notes: it goes into the space under the Arabic.
  const above =
    notes.length > 0 ? LAYOUT.SPACING.SMALL : LAYOUT.SPACING.MEDIUM + LAYOUT.SPACING.SMALL;
  const arabicStyle = getArabicTextStyle(
    size,
    { lineHeight, marginVertical: -spare, paddingVertical: 0 },
    font,
  );

  return (
    // The views are kept for TalkBack: without them it reads the notes between the words.
    <View
      collapsable={false}
      style={{
        // The notes belong to the sentence above them, so the space goes below.
        marginTop: -above - reach,
        paddingBottom: Math.max(0, LAYOUT.SPACING.MEDIUM - reach),
      }}
    >
      <View collapsable={false} style={styles.row}>
        <View collapsable={false} style={[styles.notes, { paddingVertical: reach }]}>
          {notes.map(word => (
            <WordNote key={word.id} arabicStyle={arabicStyle} word={word} onPress={onNotePress} />
          ))}
        </View>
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
            <Icon
              color={colors.textTertiary}
              name={isShown ? 'chevron-up' : 'chevron-down'}
              size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            />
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
  row: {
    alignItems: 'flex-end',
    // From the right, as the sentence runs, for the eye and for a screen reader.
    direction: 'rtl',
    flexDirection: 'row',
    paddingRight: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  button: {
    alignItems: 'center',
    height: MIN_TOUCH_TARGET.MEDIUM,
    justifyContent: 'center',
    // From the edge of the screen, so the notes give up less of their width.
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
  notes: {
    columnGap: LAYOUT.SPACING.XLARGE,
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  note: {
    alignItems: 'center',
    columnGap: LAYOUT.SPACING.SMALL,
    flexDirection: 'row',
    maxWidth: '100%',
  },
  gloss: { flexShrink: 1 },
  english: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingBottom: LAYOUT.SPACING.SMALL,
    paddingTop: LAYOUT.SPACING.TINY,
  },
});
