/**
 * What the shape of a word says, where no letter is simply added to its end.
 *
 * Arabic builds much of its grammar into the middle of a word: قَلْب "heart" is قُلُوب
 * "hearts", أَكْبَر is "great" made "greater", and the alef of كَاتِب turns "write" into
 * "writer". The letters that do it are as regular as an ending, and English shows the
 * same thing as "-s", "-er", "-est" or "one who". A shape alone proves nothing (كِتَاب
 * "book" is built like جِبَال "mountains"), so each is only used with its English.
 */
import { type Letter, sounds } from './letters';

/** Letter ranges, end exclusive. */
export type Ranges = [number, number][];

const spell = (letters: readonly Letter[]): string => letters.map(l => l.char).join('');

/** Plurals whose shape is shared with many singulars, so that they are known by name. */
const LAST_LETTER =
  /^(?:[إا]خو|صبي|فتي|طلب|سحر|ظلم|كفر|برر|فسق|عبد|خزن|حفظ|ورث|كتب|خدم|فجر|قتل)[ةت]$/;
/** Singulars that English says as a plural: عِنَان "reins", عَلَانِيَة "open deeds". */
const SINGULAR = /^(?:سلاح|عنان|قياد|قماط|سجال|لباس|عقاب|فراش|حساب|عموم|خصوص|علاني[ةت])$/;
const SHORT_WITH_ALEF = /^(?:ليال|معان|جوار|مبان|أراض|معاص|مواد|خواص|حواس|مضار|دواب|مشاق|عوام)ي?$/;

/** The letters that make a noun plural from the inside: أَعْمَال, قُلُوب, عُلَمَاء, مَسَاجِد. */
export function brokenPlural(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  const word = letters.slice(start, end);
  const [a, b, c, d] = word;
  const text = spell(word);
  const size = word.length;
  const at = (from: number, to = from + 1): [number, number] => [start + from, start + to];
  if (!a || !b || !c || size < 4) return undefined;
  // Before a pronoun the ة is written ت, and the ء sits on a seat.
  const closed = /[ةت]$/.test(text);
  const hamza = /ا[ءؤئ]$/.test(text);
  if (SINGULAR.test(text)) return undefined;

  if (LAST_LETTER.test(text)) return [at(size - 1)];
  if (/^[بس]ن[يو]ن?$/.test(text)) return [at(2, size)];
  if (SHORT_WITH_ALEF.test(text)) return [at(2)];

  if (/^[أا]/.test(text) && sounds(a, 'a')) {
    // أَوْلِيَاء, and أَحِبَّاء with its two last root letters written as one.
    if (hamza && (size === 6 || (size === 5 && c.double))) return [at(0), at(size - 2, size)];
    // أَعْمَال, and أَيَّام likewise.
    if (size === 5 && d?.char === 'ا' && sounds(b, 'o') && sounds(c, 'a')) return [at(0), at(3)];
    if (size === 4 && c.char === 'ا' && b.double) return [at(0), at(2)];
    // أَسْئِلَة and أَدِلَّة.
    if (closed && size === 5 && sounds(b, 'o') && sounds(c, 'i')) return [at(0), at(4)];
    if (closed && size === 4 && c.double && sounds(b, 'i')) return [at(0), at(3)];
    // أَنْفُس, and أَيْدِي with its weak last letter.
    if (size === 4 && sounds(b, 'o') && (c.vowel === 'u' || (c.vowel === 'i' && d?.char === 'ي'))) {
      return [at(0)];
    }
  }
  // آيَات and صِفَات have the regular ending ـَات.
  if (size === 4 && c.char === 'ا' && d?.char === 'ت') return undefined;
  if (a.char === 'آ' && size === 4 && c.char === 'ا') return [at(2)];
  // عُلَمَاء
  if (hamza && size === 5 && sounds(a, 'u') && sounds(b, 'a')) return [at(3, 5)];
  // قُضَاة
  if (closed && size === 4 && c.char === 'ا' && a.vowel === 'u' && sounds(b, 'a'))
    return [at(2, 4)];
  // إِخْوَان
  if (size === 5 && /ان$/.test(text) && sounds(b, 'oi') && /[ui]/.test(a.vowel)) return [at(3, 5)];
  // قُلُوب, and عِيُون with its first vowel bent to the yāʾ.
  if (
    size === 4 &&
    c.char === 'و' &&
    !c.double &&
    sounds(a, 'ui') &&
    sounds(b, 'u') &&
    sounds(c, 'o')
  ) {
    return [at(2)];
  }
  // جِبَال, and كُفَّار.
  if (
    size === 4 &&
    c.char === 'ا' &&
    sounds(b, 'a') &&
    (b.double ? sounds(a, 'u') : sounds(a, 'i'))
  ) {
    return [at(2)];
  }
  // مَسَاجِد, شَيَاطِين, مَلَائِكَة, and خَطَايَا.
  if (size >= 5 && c.char === 'ا' && sounds(a, 'a') && sounds(b, 'a') && !b.double && d) {
    if (sounds(d, 'i') || (size === 5 && d.vowel === 'a' && /[اى]$/.test(text))) return [at(2)];
  }
  return undefined;
}

/** The أَ of أَكْبَر "greater", أَشَدّ "stronger", and the last letter of كُبْرَى. */
export function elative(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  const [a, b, c, d] = letters.slice(start, end);
  const size = end - start;
  if (!a || !b || !c) return undefined;
  if (a.char === 'أ' ? sounds(a, 'a') : a.char === 'ا' && a.vowel === 'a') {
    if (size === 4 && sounds(b, 'o') && sounds(c, 'a') && c.char !== 'ا')
      return [[start, start + 1]];
    if (size === 3 && sounds(b, 'a') && (c.double || c.vowel === '')) return [[start, start + 1]];
  }
  const feminine =
    size === 4 && a.vowel === 'u' && sounds(b, 'o') && sounds(c, 'a') && /[ىا]/.test(d?.char ?? '');
  return feminine ? [[start + 3, start + 4]] : undefined;
}

/** What makes a word its doer: the مُ of مُؤْمِن "believer", the alef of كَاتِب "writer". */
export function doer(letters: readonly Letter[], start: number, end: number): Ranges | undefined {
  const word = letters.slice(start, end);
  const text = spell(word);
  // وَاحِد is "one" itself, عَامَّة a crowd, and جَارِيَة a girl.
  if (/^(?:واحد[ةت]?|عام[ةت]?|خاص[ةت]?|جاري[ةت]|راحل[ةت]|داب[ةت])$/.test(text)) return undefined;
  // Under the ending of a plural or a feminine the shape is the same.
  // So is it under the alef of مُؤْمِنًا "a believer".
  const carrier =
    word.at(-1)?.char === 'ا' && (word.at(-1)?.vowel === 'n' || word.at(-2)?.vowel === 'n');
  const ending = /(?:ون|ين|ان|ات)$/.test(text) ? 2 : carrier || /[ةتيو]$/.test(text) ? 1 : 0;
  const at =
    doerLetter(word, false) ??
    (ending ? doerLetter(word.slice(0, -ending), ending === 2) : undefined);
  return at === undefined ? undefined : [[start + at, start + at + 1]];
}

function doerLetter(word: readonly Letter[], clipped: boolean): number | undefined {
  const [a, b, c] = word;
  const [last, inner] = [word.at(-1), word.at(-2)];
  if (!a || !b || !c || !last || !inner) return undefined;
  // The kasra tells مُعَلِّم "teacher" from مُعَلَّم "taught".
  if (a.char === 'م' && a.vowel === 'u') {
    const weak = word.length === 3 && last.vowel === 'n' && !last.double;
    return weak || (word.length > 3 && inner.vowel === 'i') ? 0 : undefined;
  }
  if (a.vowel !== 'a' || a.char === 'أ') return undefined;
  if (b.char === 'ا') {
    // ضَالّ writes its two last letters as one; قَاضٍ and بَاقِينَ have lost a weak one.
    const short = c.double || c.vowel === 'n' || (clipped && c.vowel === 'i');
    return (word.length === 4 && c.vowel === 'i') || (word.length === 3 && short) ? 1 : undefined;
  }
  // خَيَّاط, one who does it for a living, or all the time.
  return word.length === 4 && c.char === 'ا' && b.double ? 2 : undefined;
}

/** The letter that carries a mark, or one that is a part of its own. */
interface Mark {
  at: Ranges;
  onVowel: boolean;
}

/** The vowel that makes "wrote" into "was written": كُتِبَ against كَتَبَ, يُكْتَبُ against يَكْتُبُ. */
export function passive(
  letters: readonly Letter[],
  start: number,
  end: number,
  present: boolean,
): Mark | undefined {
  const word = letters.slice(start, end);
  const mark = (at: number, onVowel = true): Mark => ({
    at: [[start + at, start + at + 1]],
    onVowel,
  });
  const [a, b, c] = word;
  // كُنَّا "we were" is no passive: the "were" is the verb itself.
  if (!a || !b || /^كن/.test(spell(word))) return undefined;
  // The ending of يُكْتَبَانِ "they are both written" has a vowel of its own.
  const dual = word.length > 4 && word.at(-2)?.char === 'ا' && word.at(-1)?.vowel === 'i';
  const last = word.length - (dual ? 3 : 1);

  // يُكْرَمُ "he is honoured" against يُكْرِمُ "he honours": the vowel before the last root letter.
  if (present && a.vowel === 'u' && !word.slice(1, last).some(l => l.vowel === 'i')) {
    const at = word.findLastIndex((l, i) => i > 0 && i < last && l.vowel === 'a');
    if (at > 0) {
      const long = /[اى]/.test(word[at + 1]?.char ?? '') && word[at + 1]?.vowel === '';
      return long ? mark(at + 1, false) : mark(at);
    }
  }
  // قِيلَ "it was said", from قَالَ.
  if (a.vowel === 'i' && b.char === 'ي' && sounds(b, 'o') && c?.vowel === 'a')
    return mark(1, false);
  // رُدَّ "it was returned", but not ثُمَّ "then".
  if (a.vowel === 'u' && b.double && b.vowel === 'a' && a.char !== 'ث') return mark(0);

  // كُتِبَ, عُلِّمَ, أُكْرِمَ, تُوُفِّيَ, اُسْتُخْرِجَ: "u" up to the "i" before the last root letter.
  const kasra = word.findIndex(
    (l, i) => i > 0 && l.vowel !== 'u' && l.vowel !== 'o' && l.vowel !== '',
  );
  const root = word[kasra + 1];
  if (kasra < 1 || word[kasra]?.vowel !== 'i' || !root) return undefined;
  // يُكْرِمَ and تُكْرِمَ are present tense.
  if (/[يتن]/.test(a.char) && kasra > 1 && word[1]?.vowel !== 'u') return undefined;
  const after = spell(word.slice(kasra + 2));
  const past =
    (root.vowel === 'a' && /^(?:ت|ا|تا)?$/.test(after)) ||
    (root.vowel === 'u' && /^وا?$/.test(after)) ||
    (root.vowel === 'o' && /^(?:ت|تم|تما|نا|ن)$/.test(after));
  if (!past) return undefined;
  // اِصْبِرُوا "be patient" has its "u" after the "i": it is an order.
  const at = word.findLastIndex((l, i) => i < kasra && l.vowel === 'u');
  return at < 0 || (at > 0 && a.char !== 'ا') ? (a.vowel === 'u' ? mark(0) : undefined) : mark(at);
}

/** What makes a word what is done to: the مَـ…ـو of مَذْكُور "mentioned", the fatḥa of مُنَظَّم "organized". */
export function done(letters: readonly Letter[], start: number, end: number): Mark | undefined {
  const word = letters.slice(start, end);
  const text = spell(word);
  const [a, b, c, d] = word;
  if (a?.char !== 'م' || !b || !c || !d) return undefined;
  if (a.vowel === 'a' && sounds(b, 'o') && c.vowel === 'u' && d.char === 'و' && word.length > 4) {
    return {
      at: [
        [start, start + 1],
        [start + 3, start + 4],
      ],
      onVowel: false,
    };
  }
  if (a.vowel !== 'u') return undefined;
  const carrier =
    word.at(-1)?.char === 'ا' && (word.at(-1)?.vowel === 'n' || word.at(-2)?.vowel === 'n');
  const closed = /[ةت]$/.test(text);
  const tail = /(?:ون|ين|ان|ات)$/.test(text) ? 2 : carrier || closed ? 1 : 0;
  const stem = word.slice(0, word.length - tail);
  // مُنْتَهِي "advanced" and مُهْتَدُون "guided" are doers whose last root letter is weak.
  if (letters[end]?.char === 'ي' || (stem.length === 4 && stem[2]?.char === 'ت')) return undefined;
  // مُقَارَنَة "comparison" and مُقْتَضَى "requirement" name a thing.
  if ((closed && stem[2]?.char === 'ا') || text.endsWith('ى')) return undefined;
  // The kasra of مُنَظِّم "organizer" would make it the doer.
  const at = stem.length - 2;
  return at > 1 && stem[at]?.vowel === 'a' && !stem.slice(1, at).some(l => l.vowel === 'i')
    ? { at: [[start + at, start + at + 1]], onVowel: true }
    : undefined;
}

/** Whether a word says what someone is like: سَاجِد, مُطْمَئِنّ, عَجِل, آمِن. */
export function describing(letters: readonly Letter[], start: number, end: number): boolean {
  const [a, b] = letters.slice(start, end);
  return (
    !!doer(letters, start, end) ||
    (a?.char === 'م' && a.vowel === 'u') ||
    (b?.vowel === 'i' && (a?.char === 'آ' || a?.vowel === 'a'))
  );
}

/** The tanwīn that leaves a noun as "a man": on رَجُلٌ its last letter carries it, on رَجُلًا an alef. */
export function indefinite(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  const [last, before] = [letters[end - 1], letters[end - 2]];
  if (end !== letters.length || end - start < 2) return undefined;
  const carried = /[اى]/.test(last?.char ?? '') && before?.vowel === 'n';
  return last?.vowel === 'n' || carried ? [[end - 1, end]] : undefined;
}

/** Words that end in a kasra whatever their place in the sentence. */
const ALWAYS_KASRA =
  /^(?:هذه|هؤلاء|أولاء|من|عن|في|التي|الذي|إن|أن|قد|لم|لمن|هل|بل|أو|لو|أي|كي|إذ|أمس|حيث)$/;

/** The kasra that makes "the house" into "of the house": بَابُ الْبَيْتِ. */
export function belonging(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  // The kasra before the ـِي of "my" is there for the yāʾ.
  if (end - start < 2 || letters[end - 1]?.sound !== 'i' || letters[end]?.char === 'ي')
    return undefined;
  const text = spell(letters.slice(start, end));
  // The ن of a dual always has it: الْوَالِدَيْنِ "the two parents".
  const dual = end - start > 3 && /ين$/.test(text) && letters[end - 3]?.vowel === 'a';
  return dual || ALWAYS_KASRA.test(text) ? undefined : [[end - 1, end]];
}

/** Names and shapes that take a fatḥa where others take the kasra of "of": أَهْلِ مَكَّةَ. */
export function belongingInFatha(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  const text = spell(letters.slice(start, end));
  // Of the five nouns that are written with a long vowel: ابْنُ أَبِي طَالِبٍ.
  if (/^(?:أبي|أخي|ذي)$/.test(text)) return [[end - 1, end]];
  return accusative(letters, start, end);
}

/** The fatḥa of a noun with no tanwīn, as in يَوْمَ "on the day". The one of ـِينَ is always there. */
export function accusative(
  letters: readonly Letter[],
  start: number,
  end: number,
): Ranges | undefined {
  const text = spell(letters.slice(start, end));
  if (
    letters[end - 1]?.vowel !== 'a' ||
    /^(?:[وف]?ال|[مع]م$|فيم$|لم$|ثم$)|.{2}[ويا]ن$/.test(text)
  ) {
    return undefined;
  }
  return end - start > 1 ? [[end - 1, end]] : undefined;
}

/** The ت that turns a verb on its doer: تَجَمَّلَ, اغْتَسَلَ "he washed himself", تَحَابُّوا "one another". */
export function reflexive(
  letters: readonly Letter[],
  start: number,
  end: number,
  present: boolean,
): Ranges | undefined {
  const word = letters.slice(start, end);
  const at = (index: number): Ranges => [[start + index, start + index + 1]];
  // يَتَطَهَّرُ, and its past تَطَهَّرَ or order تَطَهَّرْ.
  if (present && word[1]?.char === 'ت' && word[1].vowel === 'a' && word.length > 4) return at(1);
  const doubled = word[2]?.double || word[2]?.char === 'ا';
  if (word[0]?.char === 'ت' && word[0].vowel === 'a' && doubled && word.length > 3) return at(0);
  // اِغْتَسَلَ and يَغْتَسِلُ: the ت stands after the first letter of the root.
  const [first, second, infix, next] = word;
  if (infix?.char !== 'ت' || infix.vowel !== 'a' || !sounds(second, 'o') || !next) return undefined;
  if (!present && first?.char !== 'ا') return undefined;
  // يَفْتَحُ "he opens" has a ت of its own, with one letter after it and an ending.
  const long = word.length > 4 && (/[ai]/.test(next.vowel) || next.char === 'ا');
  return long || next.double || (next.vowel === 'i' && !present) ? at(2) : undefined;
}

/** What makes "be clear" into "make clear": the doubled letter of بَيَّنَ, the أَ of أَضْحَكَ. */
export function causing(
  letters: readonly Letter[],
  start: number,
  end: number,
  present: boolean,
): Ranges | undefined {
  const word = letters.slice(start, end);
  const middle = present ? 2 : 1;
  const [a, b, c] = word;
  if (!a || !b || !c) return undefined;
  const after = word[middle + 1];
  // يُحِبُّ and رَدَّتْ double their last root letter, and have no other after it.
  const isRoot = !!after && !(after.char === 'ت' && after.vowel === 'o') && after.char !== 'و';
  const opens = present ? a.vowel === 'u' : a.char !== 'أ';
  if (word[middle]?.double && opens && word[middle - 1]?.vowel === 'a' && isRoot) {
    return [[start + middle, start + middle + 1]];
  }
  // أَضْحَكَ, and أَقَامَ with its weak middle letter.
  const past = (sounds(b, 'o') && c.vowel === 'a') || (b.vowel === 'a' && c.char === 'ا');
  return past && a.char === 'أ' && a.vowel === 'a' ? [[start, start + 1]] : undefined;
}

/** The سْتَ of اسْتَغْفَرَ, which makes "forgive" into "ask for forgiveness". */
export function asking(letters: readonly Letter[], start: number, end: number): Ranges | undefined {
  const text = spell(letters.slice(start, end));
  const at = text.startsWith('است') ? 0 : /^[يتنأم]ست/.test(text) ? 1 : -1;
  if (at < 0 || end - start < at + 5 || !sounds(letters[start + (at || 1)], 'o')) return undefined;
  return [[start + at, start + (at || 1) + 2]];
}
