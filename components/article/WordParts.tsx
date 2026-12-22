import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useArabicWordAnalysis } from '@/hooks/vocabulary';
import { generateColorCodedSegments } from '@/utils/colorCodedTextUtils';
import { getWordParts } from '@/utils/wordParts';

interface WordPartsProps {
  arabic: string;
  english: string;
}

/**
 * The coloured parts of a word, each over its own meaning. The colours say that
 * a word is built from parts; this says what each one is, where the reader is
 * already looking. Nothing for a word with a single part.
 */
export function WordParts({ arabic, english }: WordPartsProps) {
  const colors = useColors();
  const { coloredSegments, formattedAnalysis, analysis } = useArabicWordAnalysis(arabic, english);
  const parts = getWordParts(
    coloredSegments,
    generateColorCodedSegments({
      text: english,
      formattedAnalysis,
      analysis,
      colors,
      defaultColor: colors.text,
    }),
  );
  if (parts.length === 0) return null;

  return (
    <View
      accessible
      accessibilityLabel={parts.map(part => `${part.arabic} ${part.english}`).join(', ')}
      style={styles.row}
      testID="word-parts"
    >
      {parts.map(part => {
        const color = { color: part.color };
        return (
          <View key={part.color} style={styles.part}>
            <ThemedText type="arabicCompact" align="center" skipDefaultColor style={color}>
              {part.arabic}
            </ThemedText>
            <ThemedText type="caption" align="center" skipDefaultColor style={color}>
              {part.english}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // The parts stand in the order the word is read, right to left, in any app language.
  row: {
    columnGap: LAYOUT.SPACING.LARGE,
    direction: 'ltr',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: LAYOUT.SPACING.SMALL,
  },
  part: {
    alignItems: 'center',
    flexShrink: 1,
  },
});
