import { useColors } from '@/hooks/theme/useColors';
import type { ColoredSegment } from '@/types/vocabulary.types';
import {
  type analyzeArabicWord,
  type formatWordAnalysis,
  getWordColoring,
  resolveArabicSegments,
} from '@/utils/arabicWordAnalysis';

interface UseArabicWordAnalysisResult {
  /** Whether the word has analyzable components */
  hasComponents: boolean;
  /** Colored segments for rendering */
  coloredSegments: ColoredSegment[];
  /** Original analysis for detailed information */
  analysis: ReturnType<typeof analyzeArabicWord> | null;
  /** Formatted analysis for tooltip display */
  formattedAnalysis: ReturnType<typeof formatWordAnalysis> | null;
}

/**
 * Hook for analyzing Arabic words and providing color-coded segments
 * React Compiler auto-memoizes these derivations
 */
export function useArabicWordAnalysis(
  arabicWord: string,
  englishTranslation: string,
  enabled = true,
): UseArabicWordAnalysisResult {
  const colors = useColors();

  if (!enabled || !arabicWord || !englishTranslation) {
    return {
      analysis: null,
      formattedAnalysis: null,
      hasComponents: false,
      coloredSegments: [{ text: arabicWord, color: colors.text, type: 'root' }],
    };
  }
  const coloring = getWordColoring(arabicWord, englishTranslation);
  return {
    ...coloring,
    hasComponents: coloring.analysis.hasComponents,
    coloredSegments: resolveArabicSegments(coloring, colors, colors.text),
  };
}
