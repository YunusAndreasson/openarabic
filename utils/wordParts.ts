import type { ColoredTextSegment } from '@/utils/colorCodedTextUtils';
import type { ColoredSegment } from '@/types/vocabulary.types';

export interface WordPart {
  arabic: string;
  english: string;
  color: string;
}

const LETTER = /\p{L}/u;
/** What clings to a run of the gloss: spaces, slashes, the brackets of a supplied "[the]". */
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/** Carries a lone vowel mark, which has no letter to sit on once it leaves its word. */
const TATWEEL = '\u0640';

/** The runs of one side, joined under their colour, in reading order. */
function byColor(segments: readonly { text: string; color: string }[], gap: string) {
  const joined = new Map<string, string>();
  let previousColor: string | undefined;
  for (const { text, color } of segments) {
    const before = joined.get(color);
    if (!before) joined.set(color, text);
    else if (previousColor === color) joined.set(color, before + text);
    // "the tucking up of the sleeves": the same word twice is named once.
    else if (before !== text) joined.set(color, before + gap + text);
    previousColor = color;
  }
  return joined;
}

/**
 * A word taken apart where its colours change, each Arabic part with the English
 * it stands for: وَ "and", الْ "the", بَيْتِ "house".
 *
 * The two sides are matched on the colour they already share. Empty when any part
 * is left without a partner: a half-named word would teach something untrue.
 */
export function getWordParts(
  arabicSegments: readonly ColoredSegment[],
  englishSegments: readonly ColoredTextSegment[],
): WordPart[] {
  const arabic = byColor(
    arabicSegments.flatMap((segment, index) => {
      const previous = arabicSegments[index - 1];
      if (LETTER.test(segment.text) || previous?.color === segment.color) return [segment];
      // A vowel apart from the letters it is coloured with adds nothing to them.
      const isNamed = arabicSegments.some(
        other => other.color === segment.color && LETTER.test(other.text),
      );
      return isNamed ? [] : [{ ...segment, text: TATWEEL + segment.text }];
    }),
    '…',
  );
  const english = byColor(
    englishSegments
      .map(({ text, color }) => ({ text: text.replace(EDGE, ''), color }))
      .filter(({ text }) => text),
    ' … ',
  );
  if (arabic.size < 2 || arabic.size !== english.size) return [];

  const parts: WordPart[] = [];
  for (const [color, text] of arabic) {
    const meaning = english.get(color);
    if (!meaning) return [];
    parts.push({ arabic: text, english: meaning, color });
  }
  return parts;
}
