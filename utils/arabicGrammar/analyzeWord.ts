/**
 * Lines the parts of an Arabic word up with the English words that translate them.
 *
 * Arabic writes "so I informed him" as one word, فَأَخْبَرْتُهُ. This finds the parts
 * that carry grammar (فَـ so, ـتُ I, ـهُ him) and, for each, the exact words of the
 * gloss it stands for. A part with no English of its own is left alone, and so is
 * an English word no part accounts for: a colour is a claim that the two mean the
 * same, and a wrong claim teaches something untrue.
 *
 * It works by trying readings. The spelling and vowels of a word allow a handful of
 * ways to cut it (وَجَدَ is "he found", not "and" + جَدَ), each reading claims what it can
 * in the gloss, and the one that explains most with least assumed wins.
 *
 * Checked against the whole library by `scripts/benchmark-coloring.mjs`.
 */
import {
  ANY_PREPOSITION,
  COMMAND,
  COMMANDED,
  CONJUNCTIONS,
  EMPHASIS,
  FUTURE,
  I,
  LIKENESS,
  NOT_A_PREPOSITION,
  OATH,
  PRESENT_SUBJECT,
  PRONOUNS,
  PURPOSE,
  QUESTION,
  SECOND_WORDS,
  SHE,
  SMALL_WORDS,
  THE,
  THEY,
  THEY_BOTH,
  TRANSLITERATED_ARTICLE,
  TWO,
  WE,
  YOU,
  YOU_TWO,
} from '@/constants/arabicGrammar';
import type { GrammarRole } from '@/types/ui/theme.types';

import { Gloss, phrases, type Phrases, type Span } from './gloss';
import { type Letter, readLetters, sounds, spells } from './letters';

interface GrammarPart {
  role: GrammarRole;
  /** Where it is in the Arabic. Two runs for a pair that work as one: يَـ…ـونَ "they". */
  arabic: Span[];
  /** Where its meaning is in {@link WordAnalysis.english}. */
  english: Span;
}

export interface WordAnalysis {
  arabic: string;
  /** The gloss as shown, with "[the]" where Arabic writes an article English leaves out. */
  english: string;
  parts: GrammarPart[];
}

/** An article the gloss leaves out, to be supplied as "[the]". */
const SUPPLIED = 'supplied';
type Claim = Span | typeof SUPPLIED | undefined;

interface Slot {
  role: GrammarRole;
  /** Letter ranges, end exclusive. */
  at: [number, number][];
  find: (gloss: Gloss) => Claim;
  /** How much a match says for this reading. */
  weight: number;
  /** What it costs to read this part here and find no English for it. */
  cost: number;
}

const PREPOSITION_WORDS = new Set([...ANY_PREPOSITION.keys(), 'like']);
/** A gloss that opens like this names one of many, so it has no room for "the". */
const DETERMINERS = new Set(
  (
    'a an the this that these those my your his her its our their any every each some another no one ' +
    'who whom whose which what where when is are was were am be been being has have had will would shall ' +
    'should can could may might must do does did not i he she it we you they him them me us ' +
    'today now tomorrow yesterday tonight such both all'
  ).split(' '),
);
/** ال, or the لل it becomes after لِ, whatever marks are written on it. */
const ARTICLE = /[اٱل]\p{M}*ل/u;
const DIVINE = /\b(?:god|allah|lord|creator|most high)\b/i;
/** What is left once the article is off a word it was never separable from. */
const FUSED = /^(?:له|لهم|ذي|تي|ذين|لاتي|لواتي|لائي|لذان|لذين|لتان|لتين|آن)$/;
const SUBJECT_WORDS = new Set([
  'i',
  'he',
  'she',
  'it',
  'we',
  'you',
  'they',
  'not',
  'there',
  'this',
]);
/** After one of these "it" is an object: "in it", but "as it returns". */
const TAKES_OBJECT = /^(?:in|to|with|by|of|from|on|upon|at|about|into|over|against|around)$/;
const isPronoun = (word: string) => /^(?:i|he|she|it|we|you|they)$/.test(word);
const OUR_NUN = new Set(['من', 'عن', 'إن', 'أن', 'لكن', 'كأن', 'لأن']);

const letterAt = (letters: readonly Letter[], index: number): string => letters[index]?.char ?? '';
const spelling = (letters: readonly Letter[], from: number, to: number): string =>
  letters
    .slice(from, to)
    .map(l => l.char)
    .join('');

/** An alef and lām that can be the article: no hamza, no kasra, and a lām with no vowel. */
function hasArticle(letters: readonly Letter[], at: number, assimilated: boolean): boolean {
  const lam = at + (assimilated ? 0 : 1);
  if (!assimilated && !(letterAt(letters, at) === 'ا' && sounds(letters[at], 'a'))) return false;
  const l = letters[lam];
  if (l?.char !== 'ل' || letters.length - lam < 3) return false;
  if (l.double) return assimilated && !FUSED.test(spelling(letters, lam + 1, letters.length));
  const next = letters[lam + 1];
  // الِاعْتِذَار: the lām borrows a kasra from the silent alef after it.
  if (!sounds(l, 'o') && !(l.vowel === 'i' && next?.char === 'ا')) return false;
  // الْتِزَام is its own word (root ل-ز-م): after a real article this ت would be doubled.
  if (next?.char === 'ت' && next.vowel === 'i' && !isAssimilated(letters, lam)) return false;
  return !FUSED.test(spelling(letters, lam + 1, letters.length));
}

/** Whether the letter after the lām is doubled where the article would double it: الشَّمْس. */
function isAssimilated(letters: readonly Letter[], lam: number): boolean {
  const next = letters[lam + 1];
  return (
    letters[lam]?.vowel !== 'o' ||
    !next?.vowel ||
    next.double ||
    !/[تثدذرزسشصضطظلن]/.test(next.char)
  );
}

/** Whether the letters from `at` can be a present-tense verb, from its opening letter on. */
function opensPresent(letters: readonly Letter[], at: number, end: number): boolean {
  const [first, second, third] = [letters[at], letters[at + 1], letters[at + 2]];
  if (!first || !second || end - at < 2 || !PRESENT_SUBJECT[first.char]) return false;
  if (/^(?:أنا?|نحن)$/.test(spelling(letters, at, end))) return false;
  if (!sounds(first, 'au') || first.double) return false;
  if (first.vowel !== 'a' || second.vowel !== 'a') {
    // يَسَّرَ "he made easy": the yāʾ is a root letter.
    return !(first.vowel === 'a' && second.double && first.char === 'ي' && second.char === 'س');
  }
  // تَكَلَّمَ and تَعَاوَنَ are past tense; تَتَكَلَّمُ and تَخَافُ are present.
  if (first.char === 'ت' && second.char !== 'ت') {
    if (third?.double && end - at > 3) return false;
    if (third?.char === 'ا' && end - at > 4) return false;
    // تَرَكَ, against تَضَعُ and تَرَى.
    if (end - at === 3 && third?.vowel === 'a') return false;
  }
  if (first.char === 'ي' && second.double && second.char === 'س') return false;
  return true;
}

/** Where a noun's regular plural shows in English: the "s" of "believers", the "es" of "excesses". */
function claimPlural(gloss: Gloss): Span | undefined {
  for (let i = 0; i < gloss.tokens.length; i++) {
    const { word, hyphened, end } = gloss.tokens[i] ?? { word: '', hyphened: false, end: 0 };
    if (i < gloss.opening && word !== 'ones') continue;
    if (i > gloss.opening && /^(?:of|who|that|which|for|in|to|from|with)$/.test(word))
      return undefined;
    if (hyphened || !gloss.isFree(i)) continue;
    if (/^\p{L}{3,}s$/u.test(word) && !/(?:ss|us|is|ous|'s)$/.test(word)) {
      gloss.take(i);
      return { start: end - (/(?:ss|x|ch|sh)es$/.test(word) ? 2 : 1), end };
    }
  }
  return undefined;
}

function claimPronoun(
  gloss: Gloss,
  { english }: (typeof PRONOUNS)[number],
  host: 'verb' | 'noun' | 'small',
): Span | undefined {
  const { length } = gloss.tokens;
  if (host === 'small') {
    return (
      gloss.claim(english.subject, 0, gloss.opening) ??
      gloss.claim(english.object) ??
      gloss.claim(english.either) ??
      gloss.claim(english.possessive) ??
      gloss.claim(english.subject)
    );
  }
  const certain =
    host === 'verb'
      ? (gloss.claim(english.object, 0, length, true) ?? gloss.claim(english.possessive))
      : (gloss.claim(english.possessive) ?? gloss.claim(english.object, 0, length, true));
  if (certain) return certain;
  // "it" is the subject in "it reveals" and the object in "reveals it".
  for (let i = length - 1; i >= 0; i--) {
    if (!english.either.has(gloss.word(i)) || !gloss.isFree(i)) continue;
    const isSubject =
      i < gloss.opening &&
      i < length - 1 &&
      !TAKES_OBJECT.test(gloss.word(i - 1)) &&
      !gloss.tokens.some((t, before) => before < i && !gloss.isFree(before) && isPronoun(t.word));
    if (host === 'verb' && isSubject) continue;
    return gloss.claim(english.either, i, i + 1);
  }
  return host === 'noun' ? gloss.claim(english.subject) : undefined;
}

function claimArticle(gloss: Gloss, sure: boolean): Claim {
  const written = gloss.claim(THE, 0, gloss.opening) ?? gloss.claim(THE);
  if (written) return written;
  const name = gloss.tokens.findIndex(t => t.hyphened && TRANSLITERATED_ARTICLE.test(t.word));
  if (name >= 0) return gloss.take(name);
  return sure && !DIVINE.test(gloss.text) && supplyAt(gloss) !== undefined ? SUPPLIED : undefined;
}

/** Where "[the]" goes: after the "and", "for" or "of" the gloss opens with. */
function supplyAt(gloss: Gloss): number | undefined {
  let at = 0;
  while (
    (CONJUNCTIONS['ف']?.has(gloss.word(at)) || PREPOSITION_WORDS.has(gloss.word(at))) &&
    !gloss.tokens[at]?.hyphened
  ) {
    at++;
  }
  // "to destroy him" has no noun for it.
  if (/^(?:him|them|me|us|it)$/.test(gloss.tokens.at(-1)?.word ?? '')) return undefined;
  const next = gloss.tokens[at];
  if (gloss.word(at) === 'such' && gloss.word(at + 1) === 'as') return gloss.tokens[at + 2]?.start;
  return next && !DETERMINERS.has(next.word) ? next.start : undefined;
}

const claimOpening = (wanted: Phrases) => (gloss: Gloss) => gloss.claim(wanted, 0, gloss.opening);

/** A small word is all there is to translate, so its English counts wherever it stands. */
const claimAnywhere = (wanted: Phrases) => (gloss: Gloss) =>
  gloss.claim(wanted, 0, gloss.opening) ?? gloss.claim(wanted);

/** Who did it: a pronoun before the verb, and not the "it" of "in it". */
const claimSubject = (wanted: Phrases) => (gloss: Gloss) => {
  for (let i = 0; i < gloss.tokens.length; i++) {
    // "put (you all)": an order names who it is for in brackets, after the verb.
    const noted = /\((?:to )?$/.test(gloss.text.slice(0, gloss.tokens[i]?.start));
    if (i >= gloss.opening && !noted) continue;
    if (!noted && TAKES_OBJECT.test(gloss.word(i - 1))) continue;
    const found = gloss.claim(wanted, i, i + 1);
    if (found) return found;
  }
  return undefined;
};

/** أَ asks: the auxiliary that opens the question, right before its subject. */
function claimQuestion(gloss: Gloss): Span | undefined {
  const at = QUESTION.has(gloss.word(0)) ? 0 : 1;
  return SUBJECT_WORDS.has(gloss.word(at + 1)) ? gloss.claim(QUESTION, at, at + 1) : undefined;
}

const slot = (
  role: GrammarRole,
  from: number,
  to: number,
  find: Slot['find'],
  weight = 4,
  cost = 1,
): Slot => ({ role, at: [[from, to]], find, weight, cost });

/** The endings that say who did it, as they stand before `end`. */
function subjectEndings(letters: readonly Letter[], start: number, end: number): Slot[] {
  const last = letters[end - 1];
  const before = letters[end - 2];
  if (!last || !before || end - start < 3 || last.vowel === 'n') return [];
  const found: Slot[] = [];
  const add = (length: number, english: Phrases, weight = 4.5) => {
    // كُنَّا "we were" writes the root's ن and the ending's as one.
    if (end - length - start >= (last.double || before.double ? 1 : 2)) {
      found.push(slot('subject', end - length, end, claimSubject(english), weight));
    }
  };
  const attached = end < letters.length;

  if (last.char === 'ت') {
    if (last.vowel === 'o') add(1, SHE);
    else if (sounds(before, 'o') || before.double) {
      if (sounds(last, 'u')) add(1, I);
      if (sounds(last, 'ai')) add(1, YOU);
    }
    // قَالَتِ الْمَرْأَةُ: the sukūn gives way to a kasra before an article.
    if (last.vowel === '' || (last.vowel === 'i' && before.vowel === 'a')) add(1, SHE);
  } else if (last.char === 'ا') {
    const third = letters[end - 3];
    if (before.char === 'ن' && sounds(before, 'a') && (sounds(third, 'o') || before.double)) {
      add(2, WE);
    }
    if (before.char === 'و' && !attached && sounds(before, 'o') && third) {
      add(2, THEY);
      add(2, YOU);
    }
    if (spells(letters, end - 3, 'تما')) add(3, YOU_TWO);
    // Not the alef of a pronoun, nor the last root letter of نَوَاهُ.
    const own = /(?:ه|هم|كم)ا$/.test(spelling(letters, start, end)) && !attached;
    if (before.vowel === 'a' && last.vowel === '' && !own) {
      const both = attached ? THEY : THEY_BOTH;
      if (before.char === 'ت' && third?.vowel === 'a') add(2, both);
      if (end - start > 3) add(1, both);
    }
  } else if (last.char === 'و') {
    // Before a pronoun the plural loses its silent alef: وَجَدُوهُ.
    if (attached && sounds(last, 'ou')) {
      if (spells(letters, end - 3, 'تمو')) add(3, YOU);
      else {
        add(1, THEY);
        add(1, YOU);
      }
    }
  } else if (spells(letters, end - 2, 'تم') && sounds(before, 'u')) {
    add(2, YOU);
  } else if (spells(letters, end - 2, 'تن') && sounds(before, 'u')) {
    add(2, YOU);
  } else if (last.char === 'ن' && last.vowel === 'a' && before.vowel === 'o') {
    add(1, THEY);
  }
  return found;
}

/** A present-tense verb: its opening letter, with the ending that completes it. */
function presentSubjects(letters: readonly Letter[], start: number, end: number): Slot[] {
  const first = letterAt(letters, start);
  const [last, before] = [letters[end - 1], letters[end - 2]];
  const present = PRESENT_SUBJECT[first];
  if (!present || !last || !opensPresent(letters, start, end)) return [];
  const pair = (length: number, english: Phrases): Slot => ({
    role: 'subject',
    at: [
      [start, start + 1],
      [end - length, end],
    ],
    find: claimSubject(english),
    weight: 5,
    cost: 1,
  });
  const third = first === 'ي';
  const attached = end < letters.length;
  const found = [slot('subject', start, start + 1, claimSubject(present))];
  if ((!third && first !== 'ت') || end - start < 4) return found;

  const you = third ? THEY : YOU;
  const [root, stem] = [letters[start + 1], letters[end - 3]];
  if (last.char === 'و' ? attached : /^و[نا]$/.test(spelling(letters, end - 2, end))) {
    const waw = last.char === 'و' ? last : before;
    // يَكُونَ and يَخُونَ: the و and ن are the root's.
    const hollow = end - start === 4 && waw?.vowel !== 'o' && /[كصخهم]/.test(root?.char ?? '');
    const closed = last.char !== 'ن' || sounds(last, 'a');
    if (sounds(waw, 'o') && closed && !hollow) found.push(pair(last === waw ? 1 : 2, you));
  } else if (last.char === 'ن') {
    if (before?.char === 'ا' && sounds(last, 'i')) {
      found.push(pair(2, third ? THEY_BOTH : YOU_TWO), pair(2, THEY_BOTH));
    } else if (before?.char === 'ي' && end - start > 4) {
      if (!third && sounds(last, 'a') && stem?.vowel === 'i') found.push(pair(2, YOU));
    } else if (last.vowel === 'a' && before?.vowel === 'o') found.push(pair(1, you));
  } else if (last.char === 'ا' && !attached) {
    if (before?.vowel === 'a' && before.char !== 'ه') {
      found.push(pair(1, third ? THEY_BOTH : YOU_TWO));
    }
  } else if (last.char === 'ي' && attached && !third && before?.vowel === 'i') {
    found.push(pair(1, YOU));
  }
  return found;
}

/** "two" and the plural "s", as they stand on a noun before `end`. */
function numberEndings(
  letters: readonly Letter[],
  start: number,
  end: number,
  nominal: boolean,
): Slot[] {
  const last = letters[end - 1];
  const before = letters[end - 2];
  const third = letters[end - 3];
  const size = end - start;
  if (!last || !before || size < 3) return [];
  const attached = end < letters.length;
  const two = (length: number) =>
    slot('number', end - length, end, gloss => gloss.claim(TWO), 3, 0.5);
  const many = (length: number) => slot('number', end - length, end, claimPlural, 2, 0.5);
  // The words for "two" and "both" already say it: اثْنَانِ, كِلَا.
  if (/^(?:اثن|إثن|اثنت|ثنت|كلا|كلت|الذ)/.test(spelling(letters, start, end))) return [];

  if (attached) {
    // Before a pronoun the ن drops: يَدَيْهِ "his two hands".
    const found: Slot[] = [];
    if (last.char === 'ي' && sounds(last, 'o') && before.vowel === 'a') found.push(two(1));
    if (last.char === 'ت' && before.char === 'ا' && last.vowel !== 'a' && size > 3) {
      found.push(many(2));
    }
    return found;
  }
  if (last.char === 'ن') {
    if (size < 4 || last.double) return [];
    if (before.char === 'ا' && sounds(last, 'i')) return [two(2)];
    if (before.char === 'ي' && sounds(last, 'i') && sounds(third, 'a')) return [two(2)];
    if (size < 5 || !sounds(last, 'a') || (!nominal && opensPresent(letters, start, end))) {
      return [];
    }
    if (before.char === 'و' && sounds(third, 'ua')) return [many(2)];
    // شَيَاطِين and مَسَاكِين are broken plurals; the ن is a root letter.
    const broken =
      size === 6 && letterAt(letters, start + 2) === 'ا' && !letters[start + 1]?.double;
    return before.char === 'ي' && sounds(third, 'i') && !broken ? [many(2)] : [];
  }
  if (last.char === 'ت' && before.char === 'ا' && size > 3 && last.vowel !== 'a') {
    // أَوْقَات and أَصْوَات are broken plurals, نَبَات a singular: the ت is a root letter.
    const broken =
      size === 5 && letterAt(letters, start) === 'أ' && sounds(letters[start + 1], 'o');
    const root = /^(?:نبات|سبات|ثبات|شتات|رفات|ممات|إثبات|موات|فتات)$/;
    return broken || root.test(spelling(letters, start, end)) ? [] : [many(2)];
  }
  return [];
}

/** The attached pronoun the word ends in, if its vowels allow one. */
function pronounAt(letters: readonly Letter[], start: number) {
  const end = letters.length;
  const last = letters[end - 1];
  // The ه of اللّٰه is its own.
  if (!last || last.vowel === 'n' || spells(letters, end - 3, 'لله')) return [];
  return PRONOUNS.filter(({ text }) => {
    const at = end - text.length;
    const first = letters[at];
    if (!first || at <= start || !spells(letters, at, text)) return false;
    switch (text) {
      case 'ه':
        return sounds(last, 'uio') && !last.double;
      case 'ها':
        return sounds(first, 'a') && !first.double;
      case 'هم':
      case 'هما':
        return sounds(first, 'ui') && (text === 'هما' || !last.double);
      case 'هن':
        return sounds(first, 'ui') && (last.double || last.vowel === '');
      case 'ك':
        return sounds(last, 'aio') && !last.double;
      case 'كم':
      case 'كما':
        return sounds(first, 'u') && !first.double;
      case 'كن':
        return sounds(first, 'u') && (last.double || last.vowel === '');
      case 'نا':
        return sounds(first, 'a');
      case 'ني':
        return sounds(first, 'i') && !first.double;
      default:
        return letters[end - 2]?.vowel !== 'u';
    }
  });
}

/** What was read just before a word, which limits what the word can be. */
type Before =
  'preposition' | 'pronoun' | 'article' | 'purpose' | 'command' | 'future' | 'oath' | undefined;

/** The last piece of a reading: a small word or a stem, with what is attached to its end. */
function* cores(letters: readonly Letter[], start: number, after: Before): Generator<Slot[]> {
  const end = letters.length;
  if (after === 'oath') yield [];
  if (start >= end || after === 'oath') return;
  const attached = pronounAt(letters, start - 1);

  // لَهُ, بِهِ: nothing but a preposition and a pronoun.
  if (after === 'preposition' || after === 'pronoun') {
    for (const pronoun of attached) {
      if (pronoun.text.length !== end - start) continue;
      yield [slot('pronoun', start, end, gloss => claimPronoun(gloss, pronoun, 'small'), 5)];
    }
    if (after === 'pronoun') return;
  }

  if (after !== 'article' && after !== 'future') {
    const first = letterAt(letters, start);
    for (const small of SMALL_WORDS.get(first) ?? []) {
      const { text, role, english, vowel } = small;
      if (!spells(letters, start, text)) continue;
      if (vowel && !sounds(letters[start], vowel)) continue;
      // كَانَ is a verb, not كَ + أَنَّ with its hamza left out.
      if (after === 'preposition' && /^[أإ]/.test(text) && first === 'ا') continue;
      const stop = start + text.length;
      const own = (to: number): Slot[] =>
        role && english ? [slot(role, start, to, claimAnywhere(english), 5, 0)] : [];
      if (stop === end) {
        if (role) yield own(end);
        // عَلَيَّ: the yāʾ of عَلَى and the one of "me" are written as one.
        const mine = letters[end - 1]?.double && small.pronoun && PRONOUNS.at(-1);
        if (mine && /[يى]$/.test(text)) {
          const me = (gloss: Gloss) => claimPronoun(gloss, mine, 'small');
          yield [...own(end - 1), slot('pronoun', end - 1, end, me, 5)];
        }
        continue;
      }
      if (small.pronoun) {
        for (const pronoun of attached) {
          const at = end - pronoun.text.length;
          // مِنَّا writes the two nūns of مِن + نَا as one.
          const shared = pronoun.text === 'نا' && at === stop - 1 && OUR_NUN.has(text);
          if (at !== stop && !shared) continue;
          yield [
            ...own(at),
            slot('pronoun', at, end, gloss => claimPronoun(gloss, pronoun, 'small'), 5),
          ];
        }
      }
      if (role === 'preposition' || text === 'كل') {
        for (const second of SECOND_WORDS) {
          if (!second.role || !second.english) continue;
          if (stop + second.text.length !== end || !spells(letters, stop, second.text)) continue;
          yield [...own(stop), slot(second.role, stop, end, claimOpening(second.english), 5, 0)];
        }
      }
    }
    // مِمَّا, عَمَّنْ: the ن of the preposition has become the shadda.
    const second = letters[start + 1];
    if ((first === 'م' || first === 'ع') && second?.char === 'م' && end - start === 3) {
      if (first === 'م' ? sounds(letters[start], 'i') : sounds(letters[start], 'a')) {
        for (const small of SECOND_WORDS) {
          if (!small.role || !small.english) continue;
          if (small.text.length !== 2 || !spells(letters, start + 1, small.text)) continue;
          if (small.vowel && !sounds(second, small.vowel)) continue;
          yield [
            slot('preposition', start, start + 1, claimOpening(ANY_PREPOSITION)),
            slot(small.role, start + 1, end, claimOpening(small.english), 5, 0),
          ];
        }
      }
    }
  }

  const isVerbForm = after === 'purpose' || after === 'command' || after === 'future';
  for (const pronoun of [undefined, ...attached]) {
    const stop = end - (pronoun?.text.length ?? 0);
    if (stop - start < 2) continue;
    const withPronoun = (slots: Slot[], host: 'verb' | 'noun'): Slot[] =>
      pronoun
        ? [...slots, slot('pronoun', stop, end, gloss => claimPronoun(gloss, pronoun, host), 5, 1)]
        : slots;

    // On a verb "me" is always نِي.
    const onVerb = pronoun?.text !== 'ي';
    const clipped = after === 'future' && stop - start < 3;
    if (after !== 'article' && after !== 'preposition' && onVerb && !clipped) {
      for (const present of presentSubjects(letters, start, stop)) {
        const told =
          present.at.length > 1 ? COMMANDED['many'] : COMMANDED[letterAt(letters, start)];
        const find = after === 'command' ? claimOpening(told ?? YOU) : present.find;
        yield withPronoun([{ ...present, find }], 'verb');
      }
    }
    if (isVerbForm && after !== 'purpose') continue;
    if (after === undefined && onVerb) {
      for (const ending of subjectEndings(letters, start, stop)) {
        yield withPronoun([ending], 'verb');
      }
    }
    const last = letters[stop - 1];
    const nominal =
      after !== undefined ||
      ((last?.vowel === 'i' || last?.vowel === 'u') && !opensPresent(letters, start, stop));
    for (const number of numberEndings(letters, start, stop, after !== undefined)) {
      yield withPronoun([number], 'noun');
    }
    yield withPronoun([], nominal ? 'noun' : 'verb');
  }
}

/** Every way the word can be cut, its opening parts first. */
function* readings(letters: readonly Letter[]): Generator<Slot[]> {
  const first = letters[0];
  // أَعْطَيْتَ and أَكَلَتْ open with a hamza of their own: what follows a question is a whole word.
  const canAsk =
    first?.char === 'أ' &&
    sounds(first, 'a') &&
    letters.length > 2 &&
    letters[1]?.vowel !== 'o' &&
    !(letters.length === 4 && letters[3]?.char === 'ت');
  const asks = canAsk ? [0, 1] : [0];
  for (const question of asks) {
    const opening = question ? [slot('particle', 0, 1, claimQuestion, 4, 9)] : [];
    const joint = letters[question];
    const joins =
      joint &&
      (joint.char === 'و' || joint.char === 'ف') &&
      sounds(joint, 'a') &&
      !joint.double &&
      letters.length - question > 2 &&
      // فَتْرَة: no word opens on a vowelless letter, but for the لْ of a command.
      (letters[question + 1]?.vowel !== 'o' || /[لا]/.test(letterAt(letters, question + 1)));
    for (const conjunction of joins ? [0, 1] : [0]) {
      const at = question + conjunction;
      const prefix = [...opening];
      if (conjunction && joint) {
        const words = CONJUNCTIONS[joint.char] ?? phrases();
        const find = (gloss: Gloss) => gloss.claim(words, 0, 1);
        prefix.push(slot('conjunction', question, at, find, 4, 2.5));
      }
      for (const rest of openings(letters, at, conjunction === 1)) yield [...prefix, ...rest];
    }
  }
}

/** The article, if one is written from `at`, and the word under it. */
function* articled(
  letters: readonly Letter[],
  at: number,
  assimilated: boolean,
): Generator<Slot[]> {
  if (!hasArticle(letters, at, assimilated)) return;
  const stem = at + (assimilated ? 1 : 2);
  // وَالْزَمْ "and adhere": without the doubling, only a written "the" proves an article.
  const sure = isAssimilated(letters, stem - 1);
  const the = slot('article', at, stem, gloss => claimArticle(gloss, sure), 4, 0.5);
  for (const core of cores(letters, stem, 'article')) yield [the, ...core];
}

/** What a single letter written onto the front of a word can be. */
function clitics(letters: readonly Letter[], at: number, joined: boolean): [Slot, Before][] {
  const [clitic, follower] = [letters[at], letters[at + 1]];
  // A word can open doubled where it runs on from the last one: مَا لِّمَا.
  if (!clitic || !follower || (clitic.double && at > 0)) return [];
  const { length } = letters;
  const as = (role: GrammarRole, english: Phrases, before: Before, cost = 1): [Slot, Before] => [
    slot(role, at, at + 1, claimOpening(english), 4, cost),
    before,
  ];
  // بِدْعَة and بِنْت: what follows a preposition is a whole word, and none opens vowelless
  // but the article of لِلْكِتَابِ.
  const isRoot = () =>
    (follower.vowel === 'o' && !/[لاي]/.test(follower.char) && !spells(letters, at, 'بسم')) ||
    NOT_A_PREPOSITION.test(spelling(letters, at, length));

  switch (clitic.char) {
    case 'ب':
      if (!sounds(clitic, 'i') || isRoot()) return [];
      return [as('preposition', ANY_PREPOSITION, 'preposition')];
    case 'ك':
      return sounds(clitic, 'a') && !isRoot() ? [as('preposition', LIKENESS, 'preposition')] : [];
    case 'س':
      if (!sounds(clitic, 'a') || length - at < 4) return [];
      return opensPresent(letters, at + 1, length) ? [as('particle', FUTURE, 'future', 3)] : [];
    case 'ل': {
      const found: [Slot, Before][] = [];
      const verb = opensPresent(letters, at + 1, length);
      if (sounds(clitic, 'i') && !isRoot()) {
        found.push(as('preposition', ANY_PREPOSITION, 'preposition'));
        if (verb) found.push(as('preposition', PURPOSE, 'purpose'));
      }
      if (verb && sounds(clitic, joined ? 'io' : 'i')) {
        found.push(as('particle', COMMAND, 'command', 3));
      }
      if (sounds(clitic, 'a')) {
        // Before a pronoun the preposition is لَ: لَهُ, لَكُمْ.
        found.push(as('preposition', ANY_PREPOSITION, 'pronoun'));
        found.push(as('particle', EMPHASIS, undefined, 3));
      }
      return found;
    }
    case 'ت':
      return spells(letters, at + 1, 'الله') ? [as('preposition', OATH, 'oath')] : [];
    case 'و':
      return spells(letters, at + 1, 'الله') || spells(letters, at + 1, 'الذي')
        ? [as('preposition', OATH, 'oath')]
        : [];
    default:
      return [];
  }
}

/** Every way to read the word from `at`, once an "and" or "so" is off it. */
function* openings(letters: readonly Letter[], at: number, joined: boolean): Generator<Slot[]> {
  yield* cores(letters, at, undefined);
  yield* articled(letters, at, false);
  for (const [head, before] of clitics(letters, at, joined)) {
    for (const core of cores(letters, at + 1, before)) yield [head, ...core];
    if (before !== 'preposition') continue;
    // The article keeps its alef after بِ and كَ, and loses it after لِ.
    const assimilated = letterAt(letters, at) === 'ل';
    for (const core of articled(letters, at + 1, assimilated)) yield [head, ...core];
  }
}

/** The first of the readings that explains most of the gloss. */
export function analyzeWord(arabic: string, english: string): WordAnalysis {
  const plain: WordAnalysis = { arabic, english, parts: [] };
  const gloss = new Gloss(english);
  // A one-word gloss has nothing to pair, unless an article is there to be supplied.
  if (gloss.tokens.length === 0 || (gloss.tokens.length === 1 && !ARTICLE.test(arabic))) {
    return plain;
  }
  const letters = readLetters(arabic);
  if (letters.length < 2) return plain;

  let best: { slot: Slot; claim: Exclude<Claim, undefined> }[] = [];
  let bestScore = 0;
  for (const slots of readings(letters)) {
    gloss.reset();
    let score = 0;
    const matched: typeof best = [];
    for (const part of slots) {
      const claim = part.find(gloss);
      if (claim) {
        score += part.weight;
        matched.push({ slot: part, claim });
      } else score -= part.cost;
    }
    if (score > bestScore) {
      best = matched;
      bestScore = score;
    }
  }

  // One word against one word, or one part that is the whole word, divides nothing.
  const supplied = best.some(({ claim }) => claim === SUPPLIED);
  const covered = best.reduce(
    (sum, { slot: { at } }) => sum + at.reduce((n, [from, to]) => n + to - from, 0),
    0,
  );
  if (best.length === 0 || (gloss.tokens.length < 2 && !supplied)) return plain;
  if (best.length === 1 && covered === letters.length) return plain;

  gloss.reset();
  const insertAt = supplied ? supplyAt(gloss) : undefined;
  const shift = (offset: number) =>
    insertAt !== undefined && offset >= insertAt ? offset + '[the] '.length : offset;
  const roles = new Set<GrammarRole>();
  const parts: GrammarPart[] = [];
  for (const { slot: part, claim } of best) {
    // One colour, one part: the second of a kind stays in the ink of the word.
    if (roles.has(part.role)) continue;
    roles.add(part.role);
    parts.push({
      role: part.role,
      arabic: part.at.map(([from, to]) => ({
        start: letters[from]?.start ?? 0,
        end: letters[to - 1]?.end ?? 0,
      })),
      english:
        claim === SUPPLIED
          ? { start: (insertAt ?? 0) + 1, end: (insertAt ?? 0) + 4 }
          : { start: shift(claim.start), end: shift(claim.end - 1) + 1 },
    });
  }
  return {
    arabic,
    english:
      insertAt === undefined
        ? english
        : `${english.slice(0, insertAt)}[the] ${english.slice(insertAt)}`,
    parts,
  };
}
