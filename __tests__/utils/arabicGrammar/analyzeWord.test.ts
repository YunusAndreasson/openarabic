/**
 * The analyser, word by word: which part of the Arabic is paired with which part
 * of the gloss, on both sides at once.
 *
 * A wrong colour teaches something untrue, so a new rule has to leave every word
 * here as it was. `scripts/benchmark-coloring.mjs` holds the same promises against
 * every word in the database.
 */
import { describe, expect, test } from '@jest/globals';

import { RULES, SAMPLE, type ColoredWord } from '@/__tests__/fixtures/coloredWords';
import { analyzeWord } from '@/utils/arabicGrammar/analyzeWord';
import { getArabicRuns, getEnglishRuns } from '@/utils/arabicGrammar/coloring';

/** An analysis in the fixture's own words. */
function partsOf(arabic: string, english: string): ColoredWord[2] {
  const word = analyzeWord(arabic, english);
  return Object.fromEntries(
    word.parts.map(({ role, arabic: spans, english: { start, end } }) => [
      role,
      [
        spans.map(span => word.arabic.slice(span.start, span.end)).join('…'),
        role === 'article' && word.english !== english ? '[the]' : word.english.slice(start, end),
      ],
    ]),
  );
}

describe('analyzeWord', () => {
  test.each(RULES)('%s = %s', (arabic, english, parts) => {
    expect(partsOf(arabic, english)).toEqual(parts);
  });

  test('a random sample of the published words', () => {
    expect(SAMPLE.map(([arabic, english]) => [arabic, english, partsOf(arabic, english)])).toEqual(
      SAMPLE,
    );
  });

  test('changes no letter, and pairs every colour on both sides', () => {
    for (const [arabic, english] of [...RULES, ...SAMPLE]) {
      const word = analyzeWord(arabic, english);
      const arabicRuns = getArabicRuns(word);
      const englishRuns = getEnglishRuns(word);
      const text = (runs: typeof arabicRuns) => runs.map(run => run.text).join('');
      const roles = (runs: typeof arabicRuns) =>
        [...new Set(runs.flatMap(run => run.role ?? []))].sort();

      expect(text(arabicRuns)).toBe(arabic);
      expect(text(englishRuns).replace('[the] ', '')).toBe(english.replace('[the] ', ''));
      expect(roles(arabicRuns)).toEqual(roles(englishRuns));
      expect(roles(arabicRuns)).toHaveLength(word.parts.length);
      // A mark on its own can't be painted: it belongs to the letter under it.
      for (const run of arabicRuns) expect(run.text).not.toMatch(/^\p{M}/u);
    }
  });

  test('leaves a one-word gloss alone, unless an article is missing from it', () => {
    for (const [arabic] of RULES) {
      const { english, parts } = analyzeWord(arabic, 'word');
      expect(parts.map(part => part.role)).toEqual(english === 'word' ? [] : ['article']);
    }
  });

  test.each([
    ['', ''],
    ['', 'and the house'],
    ['وَالْبَيْتِ', ''],
    ['و', 'and'],
    ['قَالَ لَهُ', 'he said to him'],
    ['—', 'em dash'],
    ['house', 'the house'],
  ])('has nothing to say about "%s" = "%s"', (arabic, english) => {
    expect(analyzeWord(arabic, english)).toEqual({ arabic, english, parts: [] });
  });

  // Offsets are taken in the text as written, never in a folded copy of it.
  test.each([
    ['وَالْبَيْتِ', 'and the İznik house', ['and', 'the']],
    ['وَالْبَيْتِ', 'and the 𝒜 house', ['and', 'the']],
    ['وَالْبَيْتِ', 'AND THE HOUSE', ['AND', 'THE']],
    ['وَالْبَيْتِ', '  and   the house ', ['and', 'the']],
    ['وَبَيْتُهُ', 'and his ḥouse’s', ['and', 'his']],
    ['وَبَيْتُهُ', 'and his sand, hiss', ['and', 'his']],
  ])('%s keeps its place in "%s"', (arabic, english, painted) => {
    const runs = getEnglishRuns(analyzeWord(arabic, english));
    expect(runs.filter(run => run.role).map(run => run.text)).toEqual(painted);
    expect(runs.map(run => run.text).join('')).toBe(english);
  });

  test('stays fast on a long gloss', () => {
    const start = performance.now();
    analyzeWord('فَسَيَكْفِيكَهُمُ', 'so he will '.repeat(4000));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
