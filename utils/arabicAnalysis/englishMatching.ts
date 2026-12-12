import { expandContractions, normalizeEnglish } from './normalization';

// All affix probes for a word use the same gloss. Retain only the last
// tokenization. Padding the phrase enforces whole-word boundaries.
let lastGloss: { english: string; words: Set<string>; phrase: string } | undefined;
const normalizedPatterns = new WeakMap<string[], string[]>();

export function hasEnglishMatch(english: string, patterns: string[]): string[] {
  if (lastGloss?.english !== english) {
    const tokens = normalizeEnglish(expandContractions(english)).split(/\s+/);
    lastGloss = { english, words: new Set(tokens), phrase: ' ' + tokens.join(' ') + ' ' };
  }
  let candidates = normalizedPatterns.get(patterns);
  if (!candidates) {
    candidates = patterns.map(normalizeEnglish);
    normalizedPatterns.set(patterns, candidates);
  }
  const matches: string[] = [];
  for (const [i, candidate] of candidates.entries()) {
    if (
      candidate &&
      (lastGloss.words.has(candidate) ||
        (candidate.includes(' ') && lastGloss.phrase.includes(' ' + candidate + ' ')))
    ) {
      const raw = patterns[i];
      if (raw) matches.push(raw);
    }
  }
  return matches;
}
