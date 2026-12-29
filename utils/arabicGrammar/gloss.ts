/**
 * The English side: a gloss as words that can each be claimed by one Arabic part.
 */

interface Token {
  word: string;
  start: number;
  end: number;
  /** Joined to the next word by a hyphen ("al-Hasan"), so it isn't a word of its own. */
  hyphened: boolean;
}

/** A run of the gloss, as UTF-16 offsets. */
export interface Span {
  start: number;
  end: number;
}

/** Phrases by their first word, longest first: "so that" is tried before "so". */
export type Phrases = ReadonlyMap<string, readonly string[][]>;

export function phrases(...list: string[]): Phrases {
  const byFirst = new Map<string, string[][]>();
  for (const words of list.map(text => text.split(' '))) {
    const first = words[0] ?? '';
    byFirst.set(
      first,
      [...(byFirst.get(first) ?? []), words].sort((a, b) => b.length - a.length),
    );
  }
  return byFirst;
}

/** Words that carry grammar rather than meaning. A gloss opens with a run of these. */
const FUNCTION_WORDS = new Set(
  (
    'a an the and but or nor so then thus therefore hence yet for of to in on at by with from into ' +
    'onto upon over under about against among around through within toward towards between as like ' +
    'such because since until before after than via that this these those which who whom whose what ' +
    'when whenever where whether while if though although lest unless except how why i me my we us our you ' +
    'your he him his she her it its they them their one is are am was were be been being do does did ' +
    "has have had will would shall should can could may might must let not no never don't doesn't " +
    "didn't won't isn't aren't wasn't weren't can't cannot couldn't wouldn't shouldn't haven't " +
    "hasn't hadn't indeed surely certainly truly verily already only even just also perhaps maybe " +
    'there both all two some any each every rather however order due according instead using ' +
    'concerning regarding along together away someone anyone'
  ).split(' '),
);

/** Pronouns written onto a verb: "he's" is claimed as "he". */
const PRONOUN_CONTRACTION = /^(i|he|she|it|we|you|they)'(s|m|re|ve|ll|d)$/;
const HYPHENS = new Set(['-', '‑']);
const WORD = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;

/** Whether a stretch of the gloss only carries grammar, like the "is" English adds. */
export const isGrammarOnly = (text: string): boolean =>
  Array.from(text.toLowerCase().matchAll(WORD)).every(([word]) => FUNCTION_WORDS.has(word));

export class Gloss {
  readonly tokens: Token[];
  /** Words before this one only carry grammar; it is the first with a meaning of its own. */
  readonly opening: number;
  readonly text: string;
  /** What is claimed of each word: all of it, or letters of it ("-er" and "-s" of "helpers"). */
  private readonly taken: (true | Span[] | undefined)[];

  constructor(text: string) {
    this.text = text;
    this.tokens = Array.from(text.matchAll(WORD), match => {
      const word = match[0].toLowerCase().replaceAll('’', "'");
      const pronoun = word.includes("'") ? PRONOUN_CONTRACTION.exec(word)?.[1] : undefined;
      const start = match.index;
      const end = start + (pronoun ?? word).length;
      const after = start + match[0].length;
      return {
        word: pronoun ?? word,
        start,
        end,
        hyphened: HYPHENS.has(text.charAt(after)) && /^\p{L}/u.test(text.slice(after + 1)),
      };
    });
    const first = this.tokens.findIndex(t => t.hyphened || !FUNCTION_WORDS.has(t.word));
    this.opening = first < 0 ? this.tokens.length : first;
    this.taken = this.tokens.map(() => undefined);
  }

  word(index: number): string {
    return this.tokens[index]?.word ?? '';
  }

  /** Undoes every claim, so another reading of the word can be tried on the same gloss. */
  reset(): void {
    this.taken.fill(undefined);
  }

  /** Whether nothing has claimed any of the word. */
  isFree(index: number): boolean {
    return index < this.tokens.length && this.taken[index] === undefined;
  }

  private phraseAt(index: number, wanted: Phrases): string[] | undefined {
    return wanted.get(this.word(index))?.find(words =>
      words.every((word, offset) => {
        const token = this.tokens[index + offset];
        if (token?.word !== word || token.hyphened || !this.isFree(index + offset)) return false;
        const next = this.tokens[index + offset + 1];
        return (
          offset === words.length - 1 ||
          (!!next && /^\s+$/.test(this.text.slice(token.end, next.start)))
        );
      }),
    );
  }

  /** Claims the first of `wanted` (or the last) between two word positions. */
  claim(wanted: Phrases, from = 0, to = this.tokens.length, last = false): Span | undefined {
    for (let step = 0; step < to - from; step++) {
      const at = last ? to - 1 - step : from + step;
      const found = this.phraseAt(at, wanted);
      if (!found) continue;
      let end = at + found.length - 1;
      // "she/it", "him/it": two readings of one part.
      while (
        wanted.has(this.word(end + 1)) &&
        this.isFree(end + 1) &&
        /^\s*\/\s*$/.test(this.text.slice(this.tokens[end]?.end, this.tokens[end + 1]?.start))
      ) {
        end++;
      }
      return this.take(at, end);
    }
    return undefined;
  }

  take(from: number, to = from): Span | undefined {
    const first = this.tokens[from];
    const final = this.tokens[to];
    if (!first || !final) return undefined;
    for (let i = from; i <= to; i++) this.taken[i] = true;
    return { start: first.start, end: final.end };
  }

  /** Claims the letters `from`–`to` of one word: the "him" of "himself", the "s" of "hearts". */
  takeLetters(index: number, from: number, to: number): Span | undefined {
    const token = this.tokens[index];
    const taken = this.taken[index];
    if (!token || taken === true) return undefined;
    const span = { start: token.start + from, end: token.start + to };
    if (taken?.some(other => span.start < other.end && other.start < span.end)) return undefined;
    this.taken[index] = [...(taken ?? []), span];
    return span;
  }
}
