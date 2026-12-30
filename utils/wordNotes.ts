import { State } from 'ts-fsrs';

import { CRITICAL_RETRIEVABILITY_THRESHOLD } from '@/constants/fsrs';
import type { ArticleSentence } from '@/types/articles.types';
import type { RootId } from '@/types/branded.types';
import type { SentenceWord, StudyWord } from '@/types/vocabulary.types';
import { MILLISECONDS_PER_DAY, timestampMs } from '@/utils/dateTimeUtils';
import { wordRetrievability } from '@/utils/fsrsScheduler';
import { sentencePieces } from '@/utils/sentencePieces';
import { isMasteredWord } from '@/utils/wordClassification';

/**
 * The small words that hold a sentence together: in, from, that, he. A note on each
 * would bury the words worth learning, and a tap still gives their meaning.
 */
const SMALL_WORD_TYPES: ReadonlySet<string> = new Set([
  'preposition',
  'particle',
  'conjunction',
  'pronoun',
  'relative pronoun',
  'demonstrative pronoun',
  'interjection',
]);

/** A name is noted, and is no word to practise. */
const isName = ({ word_type }: NotedWord): boolean => word_type?.name === 'proper noun';

type NotedWord = Pick<SentenceWord, 'root_id' | 'word_form' | 'english' | 'root' | 'word_type'>;

type Dictionary = NonNullable<SentenceWord['root']>;

/** What a reader knows. Decided once when a text opens, so the page stays still. */
export interface KnownWords {
  roots: ReadonlySet<number>;
  /** The same words by their bare letters, for entries stored more than once. */
  spellings: ReadonlyMap<string, readonly Dictionary[]>;
}

const MARK = /[\u064B-\u0652\u0670]/u;
const SUKUN = '\u0652';
const TATWEEL = /\u0640/gu;

/** Each letter with its marks. The last one's follow the grammar, so they are left out. */
function lettersOf(word: string): { letter: string; marks: string }[] {
  const letters: { letter: string; marks: string }[] = [];
  for (const character of word.replace(TATWEEL, '').replace(/ٱ/gu, 'ا').trim()) {
    const last = letters.at(-1);
    if (MARK.test(character)) {
      // A sukun says that there is no vowel, which a bare letter says too.
      if (last && character !== SUKUN) last.marks += character;
    } else letters.push({ letter: character, marks: '' });
  }
  const last = letters.at(-1);
  if (last) last.marks = '';
  return letters;
}

const MARKS_AND_TATWEEL = /[\u0640\u064B-\u0652\u0670]/gu;

/** The same letters as `lettersOf`, in one pass: this runs over a whole practice list. */
const bareSpelling = (word: string): string =>
  word.replace(MARKS_AND_TATWEEL, '').replace(/ٱ/gu, 'ا').trim();

const sorted = (marks: string): string => Array.from(marks).sort().join('');

/** نَوَاة and نَوَاةٌ, not مَنْ and مِنْ: no letter carries one vowel here and another there. */
function sameVowels(a: string, b: string): boolean {
  const others = lettersOf(b);
  return lettersOf(a).every(({ marks }, index) => {
    const other = others[index]?.marks ?? '';
    return !marks || !other || sorted(marks) === sorted(other);
  });
}

const meaningWords = (meaning: string): string[] =>
  meaning
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(word => word.length > 2);

/** English that only shows the Arabic word's form. */
const GRAMMAR_WORDS: ReadonlySet<string> = new Set(
  'the and his her its their him them they she you your with for from who that this was were are has have had did not let will what one upon into out off all any'.split(
    ' ',
  ),
);

/** Four letters are enough to bring "strike" and "strikes" together. */
const meaningStems = (gloss: string): Set<string> =>
  new Set(
    meaningWords(gloss)
      .filter(word => !GRAMMAR_WORDS.has(word))
      .map(word => word.slice(0, 4)),
  );

function shareMeaning(a: string | null, b: string | null): boolean {
  const words = new Set(meaningWords(a ?? ''));
  return meaningWords(b ?? '').some(word => words.has(word));
}

/**
 * The dictionary holds some words several times: نَوَاةٌ and نَوَاة, seed and seed.
 * A word learned as one is known as the other. Letters, vowels and meaning all have
 * to agree, because a missing note costs more than a needless one.
 */
const isSameEntry = (a: Dictionary, b: Dictionary): boolean =>
  sameVowels(a.letters, b.letters) && shareMeaning(a.meaning, b.meaning);

/** Holding at least some days, and not long overdue: what is forgotten gets its note back. */
export function isRemembered(word: StudyWord, now: number): boolean {
  if (word.fsrs_state !== State.Review || !isMasteredWord(word)) return false;
  const reviewed = timestampMs(word.fsrs_last_review);
  if (!Number.isFinite(reviewed)) return false;
  const days = Math.max(0, (now - reviewed) / MILLISECONDS_PER_DAY);
  return wordRetrievability(word, days) >= CRITICAL_RETRIEVABILITY_THRESHOLD;
}

// One list serves every text opened until practice changes it, and an hour moves no word
// over the line that `isRemembered` draws.
let lastKnown: { studied: readonly StudyWord[]; now: number; known: KnownWords } | undefined;
const KEEP_KNOWN_MS = MILLISECONDS_PER_DAY / 24;

/** What the practice list says its owner remembers at `now`. */
export function knownWords(studied: readonly StudyWord[], now: number): KnownWords {
  if (lastKnown?.studied === studied && Math.abs(now - lastKnown.now) < KEEP_KNOWN_MS) {
    return lastKnown.known;
  }
  const remembered = studied.filter(word => isRemembered(word, now));
  const spellings = new Map<string, Dictionary[]>();
  for (const { root } of remembered) {
    if (!root) continue;
    const bare = bareSpelling(root.letters);
    spellings.set(bare, [...(spellings.get(bare) ?? []), root]);
  }
  const known = { roots: new Set(remembered.map(word => word.root_id)), spellings };
  lastKnown = { studied, now, known };
  return known;
}

function isKnown({ root_id, root }: NotedWord, known: KnownWords): boolean {
  if (known.roots.has(root_id)) return true;
  if (!root || known.spellings.size === 0) return false;
  return !!known.spellings.get(bareSpelling(root.letters))?.some(entry => isSameEntry(entry, root));
}

const isSmallWord = ({ word_type }: NotedWord): boolean =>
  !!word_type && SMALL_WORD_TYPES.has(word_type.name);

export interface WordCount {
  /** Different words in the text, the small ones left out. */
  words: number;
  /** How many of those the reader knows. */
  known: number;
}

export interface TextNotes extends WordCount {
  /** By sentence, in the order they are read. A sentence without notes has an empty list. */
  bySentence: ReadonlyMap<number, readonly SentenceWord[]>;
  /** Sentences with nothing to note. */
  bare: number;
  /** Unknown words that come more than once, the most used first. Names are left out. */
  recurring: readonly SentenceWord[];
}

/** "Verse" and "verses" are two entries in the dictionary, and one word to learn. */
function oneOfEachMeaning(words: readonly SentenceWord[]): SentenceWord[] {
  const taken: Set<string>[] = [];
  return words.filter(word => {
    const meaning = meaningStems(word.root?.meaning ?? word.english);
    if (taken.some(one => !one.isDisjointFrom(meaning))) return false;
    taken.push(meaning);
    return true;
  });
}

/** Which of a text's words its reader knows, by root. */
function wordsMet(
  sentences: readonly ArticleSentence[],
  known: KnownWords,
  told: ReadonlySet<number>,
): Map<RootId, boolean> {
  const met = new Map<RootId, boolean>();
  for (const { sentence_words } of sentences) {
    for (const word of sentence_words ?? []) {
      if (!word.root_id || met.has(word.root_id) || isSmallWord(word)) continue;
      met.set(word.root_id, told.has(word.root_id) || isKnown(word, known));
    }
  }
  return met;
}

const countOf = (met: ReadonlyMap<RootId, boolean>): WordCount => ({
  words: met.size,
  known: [...met.values()].filter(Boolean).length,
});

/** The count alone, for a text read with its translation: opening one works out no notes. */
export const countWords = (...text: Parameters<typeof wordsMet>): WordCount =>
  countOf(wordsMet(...text));

/**
 * The words of a text its reader doesn't know, each noted where it first comes.
 *
 * A word is noted again when it returns with another meaning: نَفْس is "himself" in one
 * sentence and "soul" in the next.
 *
 * @param told - Words the reader has said they know, by root
 */
export function notesForText(
  sentences: readonly ArticleSentence[],
  known: KnownWords,
  told: ReadonlySet<number>,
): TextNotes {
  const met = wordsMet(sentences, known, told);
  const uses = new Map<RootId, { word: SentenceWord; count: number }>();
  // By entry and by spelling: some words have more than one entry.
  const noted = new Map<RootId | string, Set<string>[]>();
  const bySentence = new Map<number, readonly SentenceWord[]>();
  let bare = 0;

  for (const sentence of [...sentences].sort((a, b) => a.position - b.position)) {
    const words = [...(sentence.sentence_words ?? [])].sort((a, b) => a.position - b.position);
    const notes: SentenceWord[] = [];
    for (const { word } of sentencePieces(words, sentence.arabic)) {
      if (!word?.root_id || isSmallWord(word)) continue;
      if (met.get(word.root_id) || !word.english) continue;
      const use = uses.get(word.root_id);
      if (use) use.count += 1;
      else uses.set(word.root_id, { word, count: 1 });
      const meaning = meaningStems(word.english);
      const spelling = bareSpelling(word.word_form);
      const earlier = [...(noted.get(word.root_id) ?? []), ...(noted.get(spelling) ?? [])];
      // "He said" and "they said" are one meaning. Two glosses without a word in common are two.
      if (
        earlier.length > 0 &&
        (!meaning.size || earlier.some(one => !one.isDisjointFrom(meaning)))
      )
        continue;
      noted.set(word.root_id, [...earlier, meaning]);
      noted.set(spelling, [...earlier, meaning]);
      notes.push(word);
    }
    if (notes.length === 0) bare += 1;
    bySentence.set(sentence.id, notes);
  }

  return {
    bySentence,
    bare,
    ...countOf(met),
    recurring: oneOfEachMeaning(
      [...uses.values()]
        .filter(({ word, count }) => count > 1 && !isName(word))
        .sort((a, b) => b.count - a.count)
        .map(({ word }) => word),
    ),
  };
}
