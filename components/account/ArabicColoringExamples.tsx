import { StyleSheet, View } from 'react-native';

import { WordParts } from '@/components/article/WordParts';
import { ColoredGloss } from '@/components/common/ColoredGloss';
import { SkiaColoredArabic } from '@/components/common/SkiaColoredArabic';
import { ThemedText } from '@/components/primitives/ThemedText';
import { BODY_TEXT_METRICS, LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import type { GrammarRole } from '@/types/ui/theme.types';
import { analyzeWord } from '@/utils/arabicGrammar/analyzeWord';
import { paintArabic } from '@/utils/arabicGrammar/coloring';

/**
 * Every colour the reader paints, named, with a piece of Arabic and its English in
 * it, in the order a reader meets them. Typed by role, so a new one can't be left out.
 */
const LEGEND = Object.entries({
  article: ['الـ', 'the'],
  conjunction: ['وَ', 'and'],
  preposition: ['بِـ', 'with'],
  pronoun: ['ـهُ', 'his'],
  subject: ['يَـ', 'he'],
  number: ['ـُونَ', '-s'],
  negation: ['لَا', 'not'],
  particle: ['إِنَّ', 'indeed'],
} satisfies Record<GrammarRole, [string, string]>) as [GrammarRole, [string, string]][];

/** Real phrases through the real analyser, so the guide can't promise what the reader won't do. */
const EXAMPLES = [
  analyzeWord('وَالْبَيْتِ', 'and the house'),
  analyzeWord('بِكِتَابِي', 'with my book'),
  analyzeWord('فَقَالُوا', 'so they said'),
  analyzeWord('لِلْمُسْلِمِينَ', 'to the Muslims'),
];

/** The colour guide under "Why is Arabic text coloured?" in the help centre. */
export function ArabicColoringExamples() {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <ThemedText type="label">{STRINGS.GRAMMAR_LEGEND_TITLE}</ThemedText>
      <View>
        {LEGEND.map(([role, [arabic, english]]) => {
          const color = { color: colors.grammar[role] };
          return (
            <View key={role} accessible style={[styles.role, { borderTopColor: colors.border }]}>
              <ThemedText type="caption" style={styles.name}>
                {STRINGS.GRAMMAR_LEGEND[role]}
              </ThemedText>
              <ThemedText skipDefaultColor style={color}>
                {english}
              </ThemedText>
              <ThemedText
                type="arabicCompact"
                skipDefaultColor
                align="right"
                style={[styles.sample, color]}
              >
                {arabic}
              </ThemedText>
            </View>
          );
        })}
      </View>

      {EXAMPLES.map(analysis => (
        <View
          key={analysis.arabic}
          style={[styles.example, { borderTopColor: colors.border }]}
          testID="coloring-example"
        >
          <SkiaColoredArabic
            text={analysis.arabic}
            segments={paintArabic(analysis, colors)}
            fontSize={LAYOUT.TYPOGRAPHY.SCALE.HUGE}
          />
          <ColoredGloss analysis={analysis} />
          <WordParts analysis={analysis} />
        </View>
      ))}

      <ThemedText type="caption" style={[styles.note, { borderTopColor: colors.border }]}>
        {STRINGS.GRAMMAR_LEGEND_SINGLE_WORD_NOTE}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: LAYOUT.SPACING.MEDIUM,
    marginTop: LAYOUT.SPACING.MEDIUM,
  },
  role: {
    alignItems: 'center',
    borderTopWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    flexDirection: 'row',
    paddingVertical: LAYOUT.SPACING.TINY,
  },
  name: {
    flex: 1,
  },
  // Wide enough for the widest sample, so the English stands in a column of its own.
  sample: {
    minWidth: LAYOUT.SPACING.XXLARGE * 2,
  },
  example: {
    alignItems: 'center',
    borderTopWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    gap: LAYOUT.SPACING.SMALL,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  note: {
    borderTopWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    lineHeight: BODY_TEXT_METRICS.lineHeight,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
});
