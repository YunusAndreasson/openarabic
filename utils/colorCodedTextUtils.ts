import { CONTRACTION_MAP, EXPANSION_TO_CONTRACTION } from '@/constants/contractions';
import type { ThemeColors } from '@/types/ui/theme.types';
import type { formatWordAnalysis, WordAnalysis } from '@/utils/arabicWordAnalysis';
import {
  resolveColorName,
  shouldApplyColorCoding,
  type ValidColorName,
} from '@/utils/colorResolution';

// Helper type for formatted analysis result
type FormattedAnalysis = ReturnType<typeof formatWordAnalysis>;

interface EnglishSpan {
  start: number;
  end: number;
  colorName?: ValidColorName;
}

// The original string supplies UTF-16 offsets. Lowercasing the entire string
// before slicing would shift everything following an expanding letter such as İ.
const WORD = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;
const OF_PRONOUN = /^of (him|her|it|you|us|them|me|his|its|my|our|your|their)$/;
const SUBJECT_VERB = /^(we|they|you|he|she|i|it) (did|were|was|said)$/;

function alternatives(part: string): string[] {
  const values: string[] = [];
  for (const raw of part.split('/')) {
    // In "of your Lord" the suffix ك represents "your". Leave "of"
    // available for a separate preposition. Dual forms keep "two".
    const value = raw.trim().toLowerCase().replace(OF_PRONOUN, '$1').replace(SUBJECT_VERB, '$1');
    if (!value) continue;
    values.push(value);
    const contracted = EXPANSION_TO_CONTRACTION.get(value);
    if (contracted) values.push(contracted);
    const expanded = CONTRACTION_MAP[value];
    if (expanded) values.push(expanded);
  }
  return values;
}

interface Phrase {
  value: string;
  words: string[];
  /** What separates consecutive words: whitespace, or literal punctuation such as "+" in "a+b". */
  gaps: string[];
}

function phrase(value: string): Phrase {
  const found = Array.from(value.matchAll(WORD), m => ({
    word: m[0].replaceAll('’', "'"),
    start: m.index,
    end: m.index + m[0].length,
  }));
  return {
    value,
    words: found.map(f => f.word),
    gaps: found.slice(1).map((f, k) => value.slice(found[k]?.end, f.start)),
  };
}

const spanCache = new WeakMap<FormattedAnalysis, { text: string; spans: EnglishSpan[] }>();

function alignEnglish(formatted: FormattedAnalysis, text: string): EnglishSpan[] {
  const cached = spanCache.get(formatted);
  if (cached?.text === text) return cached.spans;
  const tokens = Array.from(text.matchAll(WORD), m => ({
    start: m.index,
    end: m.index + m[0].length,
    word: m[0].toLowerCase().replaceAll('’', "'"),
  }));
  const sections = formatted.sections
    .filter(s => s.type === 'components')
    .map(s => ({
      colorName: s.colorName,
      choices: alternatives(s.englishPart ?? '')
        .sort((a, b) => b.length - a.length)
        .map(phrase),
    }));
  const spans: EnglishSpan[] = [];
  const claimed = new Set<number>();
  for (const [index, section] of sections.entries()) {
    let selected: string | undefined;
    for (const [i, token] of tokens.entries()) {
      if (claimed.has(i)) continue;
      for (const choice of section.choices) {
        if (selected && choice.value !== selected) continue;
        if (choice.words[0] !== token.word) continue;
        const fits = choice.words.every((word, offset) => {
          if (!offset) return true;
          const next = tokens[i + offset];
          const prev = tokens[i + offset - 1];
          if (!next || !prev || next.word !== word || claimed.has(i + offset)) return false;
          const gap = text.slice(prev.end, next.start);
          const expected = choice.gaps[offset - 1] ?? ' ';
          return /^\s+$/.test(expected) ? /^\s+$/.test(gap) : gap.toLowerCase() === expected;
        });
        if (!fits) continue;
        const last = i + choice.words.length - 1;
        selected = choice.value;
        for (let k = i; k <= last; k++) claimed.add(k);
        spans.push({
          start: token.start,
          end: tokens[last]?.end ?? token.end,
          colorName: section.colorName,
        });
        break;
      }
      // Reserve later occurrences for another component claiming the same word.
      const match = selected;
      if (match && sections.some((s, j) => j > index && s.choices.some(c => c.value === match)))
        break;
    }
  }
  spans.sort((a, b) => a.start - b.start);
  spanCache.set(formatted, { text, spans });
  return spans;
}

export interface ColoredTextSegment {
  text: string;
  color: string;
  key: string;
}

export interface ColorCodedTextOptions {
  /** The text to color-code */
  text: string;
  /** Formatted analysis from Arabic word analysis */
  formattedAnalysis: FormattedAnalysis | null;
  /** Raw analysis for bracket injection check */
  analysis: WordAnalysis | null;
  /** Theme colors object */
  colors: ThemeColors;
  /** Default color for non-matched text */
  defaultColor: string;
}

/**
 * Generate color-coded text segments for rendering
 * Shared logic between WordTooltip and WordDetailsBottomSheet
 *
 * @param options - Color coding options
 * @returns Array of text segments with colors
 */
export const generateColorCodedSegments = ({
  text,
  formattedAnalysis,
  analysis,
  colors,
  defaultColor,
}: ColorCodedTextOptions): ColoredTextSegment[] => {
  // No formattedAnalysis available
  if (!formattedAnalysis?.sections?.length) {
    return [{ text, color: defaultColor, key: 'no-analysis' }];
  }

  // Get the displayed text (may include bracket injection)
  const displayedText =
    formattedAnalysis.sections.find((s: { type: string }) => s.type === 'original')?.content ||
    text;

  // Single-word check: Don't try to color parts of single-word text
  // This prevents incorrectly matching patterns inside words (e.g., "by" in "nearby")
  if (!shouldApplyColorCoding(displayedText)) {
    return [{ text: displayedText, color: defaultColor, key: 'single-word' }];
  }

  if (analysis && !analysis.hasComponents) {
    return [{ text: displayedText, color: defaultColor, key: 'no-components' }];
  }
  const sortedMatches = alignEnglish(formattedAnalysis, displayedText);
  if (!sortedMatches.length) {
    return [{ text: displayedText, color: defaultColor, key: 'no-components' }];
  }

  // Build final segments
  const parts: ColoredTextSegment[] = [];
  let currentIndex = 0;

  for (const match of sortedMatches) {
    if (match.start > currentIndex) {
      parts.push({
        text: displayedText.substring(currentIndex, match.start),
        color: defaultColor,
        key: `text-${currentIndex}`,
      });
    }

    parts.push({
      text: displayedText.substring(match.start, match.end),
      color: match.colorName ? resolveColorName(match.colorName, colors) : colors.text,
      key: `match-${match.start}`,
    });
    currentIndex = match.end;
  }

  if (currentIndex < displayedText.length) {
    parts.push({
      text: displayedText.substring(currentIndex),
      color: defaultColor,
      key: 'remaining',
    });
  }

  return parts;
};
