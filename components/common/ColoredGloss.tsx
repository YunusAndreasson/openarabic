import { ThemedText } from '@/components/primitives/ThemedText';
import { useColors } from '@/hooks/theme/useColors';
import type { ThemedTextProps } from '@/types/ui/text.types';
import type { WordAnalysis } from '@/utils/arabicGrammar/analyzeWord';
import { getEnglishRuns } from '@/utils/arabicGrammar/coloring';

interface ColoredGlossProps extends Pick<ThemedTextProps, 'type' | 'colorName' | 'style'> {
  analysis: WordAnalysis;
}

/** The English of a word, each part in the colour of the Arabic it translates. */
export function ColoredGloss({ analysis, type, colorName, style }: ColoredGlossProps) {
  const colors = useColors();
  return (
    <ThemedText type={type} colorName={colorName} style={style}>
      {getEnglishRuns(analysis).map(({ text, role }) =>
        role ? (
          <ThemedText
            key={role}
            type={type}
            skipDefaultColor
            style={[style, { color: colors.grammar[role] }]}
          >
            {text}
          </ThemedText>
        ) : (
          text
        ),
      )}
    </ThemedText>
  );
}
