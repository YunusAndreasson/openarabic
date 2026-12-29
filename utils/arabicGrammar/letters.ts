/**
 * An Arabic word as letters that know their own vowel.
 *
 * The vowel is what tells a grammatical part from a root letter spelled the same:
 * the ب of بِبَيْتٍ "in a house" is a preposition because it carries kasra, the ب of
 * بَيْتٍ is not. Stripping the marks first, as this used to, throws that away.
 */

/** The short vowel on a letter: a, u, i; o for sukūn; n for any tanwīn; '' when unwritten. */
type Vowel = 'a' | 'u' | 'i' | 'o' | 'n' | '';

export interface Letter {
  /** The base letter. Waṣla alef is a plain alef, and the Persian yāʾ is ي. */
  char: string;
  vowel: Vowel;
  /** Carries a shadda. */
  double: boolean;
  /** The vowel heard, with or without tanwīn: i in both الْبَيْتِ and بَيْتٍ. */
  sound: Exclude<Vowel, 'n'>;
  /** UTF-16 span in the original text, marks included. */
  start: number;
  end: number;
}

const VOWELS: Record<string, Vowel> = {
  '\u064E': 'a',
  '\u064F': 'u',
  '\u0657': 'u',
  '\u0650': 'i',
  '\u0652': 'o',
  '\u064B': 'n',
  '\u064C': 'n',
  '\u064D': 'n',
};
const TANWIN: Record<string, 'a' | 'u' | 'i'> = { '\u064B': 'a', '\u064C': 'u', '\u064D': 'i' };
const SHADDA = '\u0651';

/** Combining marks, the small Quranic wāw and yāʾ, and the tatweel: none is a letter of its own. */
const isMark = (code: number): boolean =>
  (code >= 0x064b && code <= 0x065f) ||
  (code >= 0x06d6 && code <= 0x06ed) ||
  (code >= 0x0610 && code <= 0x061a) ||
  code === 0x0670 ||
  code === 0x0640;
const isLetter = (code: number): boolean =>
  (code >= 0x0621 && code <= 0x064a) || (code >= 0x0671 && code <= 0x06d3);

const SAME: Record<string, string> = { '\u0671': 'ا', '\u06CC': 'ي' };

/** The letters of the word, or none when the text holds more than one word. */
export function readLetters(text: string): Letter[] {
  const letters: Letter[] = [];
  let ended = false;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    const last = letters.at(-1);
    const code = text.charCodeAt(i);
    if (isMark(code)) {
      if (!last || ended) continue;
      last.end = i + 1;
      if (char === SHADDA) last.double = true;
      const vowel = VOWELS[char];
      if (vowel) {
        last.vowel = vowel;
        last.sound = vowel === 'n' ? (TANWIN[char] ?? '') : vowel;
      }
    } else if (isLetter(code)) {
      if (ended) return [];
      letters.push({
        char: SAME[char] ?? char,
        vowel: '',
        double: false,
        sound: '',
        start: i,
        end: i + 1,
      });
    } else if (last) ended = true;
  }
  return letters;
}

/** Whether `letter` could be read with one of `vowels`. An unwritten vowel fits any. */
export function sounds(letter: Letter | undefined, vowels: string): boolean {
  return !!letter && (letter.vowel === '' || vowels.includes(letter.vowel));
}

/** Compares spelling the way careless typing varies it: a bare alef for أ/إ/آ, and ى for ي. */
function sameLetter(written: string, expected: string): boolean {
  return (
    written === expected ||
    (written === 'ا' && (expected === 'أ' || expected === 'إ' || expected === 'آ')) ||
    (written === 'ى' && expected === 'ي') ||
    (written === 'ي' && expected === 'ى')
  );
}

/** Whether the letters from `at` spell `text`. */
export function spells(letters: readonly Letter[], at: number, text: string): boolean {
  if (at < 0 || at + text.length > letters.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (!sameLetter(letters[at + i]?.char ?? '', text.charAt(i))) return false;
  }
  return true;
}
