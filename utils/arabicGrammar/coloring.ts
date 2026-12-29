/**
 * An analysed word as the app shows it: the Arabic and the gloss cut into runs
 * that share a role, and the parts named one by one.
 *
 * All three are cut from the same list of parts, so a colour can't appear on one
 * side and be missing on the other.
 */
import type { GrammarRole, ThemeColors } from '@/types/ui/theme.types';
import type { ColoredSegment } from '@/types/vocabulary.types';

import { analyzeWord, type WordAnalysis } from './analyzeWord';
import { withoutEnding } from './endings';
import { isGrammarOnly, type Span } from './gloss';

/** A stretch of text, and what it does in the word. No role is the word's own meaning. */
export interface Run {
  text: string;
  role?: GrammarRole;
}

function cut(text: string, marks: (Span & { role: GrammarRole })[]): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const { start, end, role } of marks.sort((a, b) => a.start - b.start)) {
    if (start > at) runs.push({ text: text.slice(at, start) });
    runs.push({ text: text.slice(start, end), role });
    at = end;
  }
  if (at < text.length) runs.push({ text: text.slice(at) });
  return runs;
}

export const getArabicRuns = ({ arabic, parts }: WordAnalysis): Run[] =>
  cut(
    arabic,
    parts.flatMap(({ role, arabic: spans }) => spans.map(span => ({ ...span, role }))),
  );

export const getEnglishRuns = ({ english, parts }: WordAnalysis): Run[] =>
  cut(
    english,
    parts.map(({ role, english: span }) => ({ ...span, role })),
  );

/** The Arabic of an analysed word, ready to paint. */
export const paintArabic = (analysis: WordAnalysis, colors: ThemeColors): ColoredSegment[] =>
  getArabicRuns(analysis).map(({ text, role }) => ({
    text,
    color: role ? colors.grammar[role] : colors.text,
  }));

/** An Arabic word ready to paint, coloured against its gloss. */
export const computeColoredSegments = (
  arabic: string,
  english: string,
  colors: ThemeColors,
): ColoredSegment[] => paintArabic(analyzeWord(arabic, english), colors);

interface WordPart {
  arabic: string;
  english: string;
  role?: GrammarRole;
}

/** Letters that never join to the one after them. */
const ENDS_ITS_SHAPE = /[اأإآٱءؤدذرزوةى][\p{M}]*$/u;
/** Ends in a letter: a quotation bracket or a space joins to nothing. */
const STARTS_A_JOIN = /\p{L}\p{M}*$/u;
/** The short vowel or tanwīn a word ends in, which a shadda may stand before or after. */
const LAST_VOWEL = /(\u0651?)([\u064B-\u0650])(?=\u0651?$)/u;
const TATWEEL = '\u0640';
const GAP = '…';
/** Stands for a vowel that has a part of its own. */
const TAKEN = '\uE000';

/** What no part has claimed, with a gap where a part was taken out of the middle. */
const leftover = (runs: Run[]): string =>
  runs
    .filter(run => !run.role)
    .map(run => run.text)
    .join(GAP)
    // The article English leaves out is no gap in the English.
    .replace(`[${GAP}] `, '')
    // Nor is the one after an "of" that has no part of its own.
    .replace(new RegExp(`^of ${GAP} `), 'of ')
    .split(GAP)
    // Spaces, slashes and brackets cling to a piece; the marks on its last letter are its own.
    .map(piece => piece.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''))
    .filter(Boolean)
    .join(` ${GAP} `);

/** A piece of a word drawn with the joining strokes it has inside it: ـهُ, بِـ, يَـ…ـونَ. */
function shaped(arabic: string, { start, end }: Span): string {
  const text = arabic.slice(start, end);
  const joins = (before: string) => STARTS_A_JOIN.test(before) && !ENDS_ITS_SHAPE.test(before);
  const joinsBack = joins(arabic.slice(0, start));
  const joinsOn = STARTS_A_JOIN.test(arabic.slice(end)[0] ?? '') && joins(text);
  return (joinsBack ? TATWEEL : '') + text + (joinsOn ? TATWEEL : '');
}

/**
 * A word taken apart, each Arabic part with the English it stands for:
 * وَ "and", الْـ "the", بَيْتِ "house". In the order the word is read.
 *
 * Empty when a stretch of either side would be left without a name, since a
 * half-named word would teach something untrue.
 */
export function getWordParts(analysis: WordAnalysis): WordPart[] {
  const { arabic, english, parts } = analysis;
  if (parts.length === 0) return [];

  const arabicRuns = getArabicRuns(analysis);
  const englishRuns = getEnglishRuns(analysis).map((run, i, runs) => {
    const next = runs[i + 1];
    const wasCut = !run.role && next?.role && /\p{L}$/u.test(run.text);
    if (!wasCut) return run;
    return { ...run, text: run.text.replace(/\p{L}+$/u, word => withoutEnding(word, next.text)) };
  });
  // A vowel goes to its part, and the letter it stands on stays with the word: كَتَبـ and ـَ.
  const withoutVowels = parts.reduce((text, { onVowel, arabic: [span] }) => {
    if (!onVowel || !span) return text;
    const upTo = text.slice(0, span.end).replace(LAST_VOWEL, `$1${TAKEN}`);
    return upTo + text.slice(span.end);
  }, arabic);
  const stemRuns = getArabicRuns({
    ...analysis,
    arabic: withoutVowels,
    parts: parts.filter(part => !part.onVowel),
  });
  const stem = {
    // رَجُلًا and رَجُلاً: the tanwīn goes with the alef that carries it.
    arabic: leftover(stemRuns)
      .replaceAll(TAKEN, '')
      .replace(/\u064B(?=\u0651?$)/u, ''),
    english: leftover(englishRuns),
  };
  if (stem.arabic) {
    if (!stem.english) return [];
  } else if (parts.length < 2 || !isGrammarOnly(stem.english)) {
    // إِنَّهُ "indeed it is" passes: Arabic has no "is", and every letter has its name.
    return [];
  }

  const shapedPart = (span: Span) => {
    const text = shaped(arabic, span);
    const besideTanwin = /\u064B\u0651?[اى]?$/u.test(arabic.slice(0, span.end));
    return besideTanwin ? text.replace(/^\u0640?([اى])\u064B?$/u, '\u0640\u064B$1') : text;
  };
  const named = new Map<GrammarRole, WordPart>(
    parts.map(({ role, arabic: spans, english: { start, end }, onVowel }) => {
      const meaning = english.slice(start, end);
      const isEnding = /\p{L}$/u.test(english.slice(0, start));
      return [
        role,
        {
          role,
          arabic: onVowel
            ? TATWEEL + (LAST_VOWEL.exec(arabic.slice(0, spans[0]?.end))?.[2] ?? '')
            : spans.map(span => shapedPart(span)).join(GAP),
          english: isEnding ? `-${meaning}` : meaning,
        },
      ];
    }),
  );
  const inOrder = new Set<WordPart>();
  for (const { text, role } of arabicRuns) {
    // قِ "guard" could be all vowel: its letter still comes first.
    if (role && parts.some(part => part.role === role && part.onVowel)) inOrder.add(stem);
    const part = role ? named.get(role) : /\p{L}/u.test(text) ? stem : undefined;
    if (part) inOrder.add(part);
  }
  return [...inOrder];
}
