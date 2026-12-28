import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import type { WordAnalysis } from '@/utils/arabicGrammar/analyzeWord';
import { getWordParts } from '@/utils/arabicGrammar/coloring';

/**
 * The coloured parts of a word, each over its own meaning. The colours say that
 * a word is built from parts; this says what each one is, where the reader is
 * already looking. Nothing for a word with a single part.
 */
export function WordParts({ analysis }: { analysis: WordAnalysis }) {
  const colors = useColors();
  const parts = getWordParts(analysis);
  if (parts.length === 0) return null;

  return (
    <View
      accessible
      accessibilityLabel={parts.map(part => `${part.arabic} ${part.english}`).join(', ')}
      style={styles.row}
      testID="word-parts"
    >
      {parts.map(({ arabic, english, role }) => {
        const color = { color: role ? colors.grammar[role] : colors.text };
        return (
          <View key={role ?? 'stem'} style={styles.part}>
            <ThemedText type="arabicCompact" align="center" skipDefaultColor style={color}>
              {arabic}
            </ThemedText>
            <ThemedText type="caption" align="center" skipDefaultColor style={color}>
              {english}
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
