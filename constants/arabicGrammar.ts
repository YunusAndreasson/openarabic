/**
 * The closed class of Arabic: the parts and small words whose English is known.
 *
 * Every other word is a stem, coloured only where one of these is attached to it.
 */
import type { GrammarRole } from '@/types/ui/theme.types';
import { phrases, type Phrases } from '@/utils/arabicGrammar/gloss';

/**
 * English prepositions. Which one renders an Arabic preposition depends on the
 * verb beside it (آمَنَ بِـ "believed in", مَرَّ بِـ "passed by"), so any of them may
 * stand for any Arabic one; the word's shape decides whether it holds one at all.
 */
const PREPOSITIONS = [
  'with', 'by', 'in', 'at', 'for', 'of', 'to', 'from', 'on', 'upon', 'over', 'under', 'about',
  'around', 'through', 'against', 'into', 'onto', 'via', 'using', 'among', 'amongst', 'amidst',
  'between', 'toward', 'towards', 'within', 'inside', 'near', 'beside', 'before', 'after', 'until',
  'behind', 'beyond', 'concerning', 'regarding', 'than', 'during', 'without', 'because of', 'due to',
  'according to', 'out of', 'along with', 'together with', 'instead of', 'in order to',
  'on account of', 'by means of', 'from among', 'away from', 'some of', 'on behalf of', 'as for',
]; // prettier-ignore

export const ANY_PREPOSITION = phrases(...PREPOSITIONS, 'as');
export const LIKENESS = phrases(
  'like',
  'as',
  'such as',
  'just as',
  'same as',
  'similar to',
  'as if',
);
/** كَأَنَّ "as if", in its two parts. */
export const AS = phrases('as', 'like');
export const IF = phrases('if', 'though', 'that');
const PLACES = phrases(
  'between', 'among', 'amongst', 'amid', 'after', 'before', 'above', 'over', 'on top of', 'under',
  'underneath', 'beneath', 'below', 'behind', 'beyond', 'around', 'about', 'near', 'beside', 'toward',
  'towards', 'in front of', 'ahead of', 'without', 'besides', 'other than', 'less than', 'except',
); // prettier-ignore
/** لِـ before a verb. */
export const PURPOSE = phrases(
  'to', 'so that', 'so as to', 'in order to', 'in order that', 'that', 'so', 'for',
); // prettier-ignore
/** The commanding لِـ: لِيَتَأَمَّلْ "let him reflect". */
export const COMMAND = phrases('let', 'may', 'should', 'must');
export const EMPHASIS = phrases(
  'surely', 'indeed', 'certainly', 'truly', 'verily', 'definitely', 'would', 'would have', 'would surely',
); // prettier-ignore
export const FUTURE = phrases('will', 'shall', 'going to');
/** What the ending of the second of two nouns says: بَابُ الْبَيْتِ "the door of the house". */
export const OF = phrases('of');
export const OATH = phrases('by');
export const THE = phrases('the');
/** The article of what is here now: الدُّنْيَا "this world". */
export const THIS = phrases('this');
export const NOW = /^(?:يوم|ليل[ةت]|ساع[ةت]|سن[ةت]|عام|شهر|دنيا|زمان|عصر)$/;
/** The article where a name keeps it: "al-Hasan", "ash-Shafi'i". */
export const TRANSLITERATED_ARTICLE = /^(al|ar|an|as|ash|at|ath|ad|adh|az)$/;

export const CONJUNCTIONS: Record<string, Phrases> = {
  و: phrases('and', 'but', 'while', 'when', 'or', 'nor', 'also', 'though', 'although', 'since', 'yet', 'even'),
  ف: phrases(
    'so', 'then', 'and', 'and so', 'and then', 'so then', 'then so', 'thus', 'therefore', 'hence', 'for',
    'but', 'because', 'consequently', 'whereupon', 'thereupon',
  ),
}; // prettier-ignore

/** English turns a question round; Arabic opens it with أَ. */
export const QUESTION = phrases(
  'do', 'does', 'did', 'is', 'are', 'am', 'was', 'were', 'has', 'have', 'had', 'will', 'would',
  'shall', 'should', 'can', 'could', 'might', 'whether',
); // prettier-ignore

const NOT = [
  'not', 'no', 'nor', 'never', 'neither', 'none', 'nothing', 'without', 'cannot', 'there is no',
  'do not', 'does not', 'did not', 'will not', 'shall not', 'would not', 'should not', 'must not',
  'has not', 'have not', 'had not', 'is not', 'are not', 'was not', 'were not', 'can not', 'could not',
  'am not', "don't", "doesn't", "didn't", "won't", "can't", "isn't", "aren't", "wasn't", "weren't",
  "couldn't", "wouldn't", "shouldn't", "haven't", "hasn't", "hadn't",
]; // prettier-ignore

interface SmallWord {
  text: string;
  /** Left out for a word that stays in the ink of the text, but does take a pronoun. */
  role?: GrammarRole;
  english?: Phrases;
  /** The vowel its first letter must carry when written: مِنْ "from" and مَنْ "who". */
  vowel?: string;
  /** Its second letter has no vowel: قَبْلَ "before", against قَبِلَ "he accepted". */
  closed?: boolean;
  /** Takes an attached pronoun, whose English may then be a subject: إِنَّهُ "indeed he". */
  pronoun?: boolean;
  /** May follow another small word inside one written word: مِمَّا, فِيمَا, عَمَّنْ. */
  second?: boolean;
}

const word = (
  role: GrammarRole | undefined,
  text: string,
  english: string[] = [],
  rest: Omit<SmallWord, 'role' | 'text' | 'english'> = {},
): SmallWord => ({ role, text, english: phrases(...english), ...rest });

const preposition = (text: string, vowel?: string): SmallWord => ({
  role: 'preposition',
  text,
  english: ANY_PREPOSITION,
  vowel,
  pronoun: true,
});

/** Nouns of place and time that do a preposition's work, and take a pronoun: بَيْنَهُمْ. */
const place = (text: string, english = PLACES, closed = true): SmallWord => ({
  role: 'preposition',
  text,
  english,
  closed,
  pronoun: true,
});
/** How much of something there is: كُلُّهُمْ "all of them". */
const amount = (text: string, english: string[]) =>
  word('number', text, english, { pronoun: true });

const THAT = ['that', 'this', 'those', 'these', 'it'];

/** Longest first, so لَكِنْ is read before the لَ it opens with. */
const words: readonly SmallWord[] = [
  preposition('من', 'i'),
  preposition('عن', 'a'),
  preposition('في', 'i'),
  preposition('على'),
  preposition('إلى', 'i'),
  preposition('مع', 'a'),
  preposition('عند'),
  preposition('لدى', 'a'),
  preposition('حتى', 'a'),
  ...['بين', 'بعد', 'قبل', 'فوق', 'تحت', 'خلف', 'حول', 'نحو', 'دون'].map(text => place(text)),
  ...['أمام', 'وراء'].map(text => place(text, PLACES, false)),
  place('مثل', LIKENESS),

  amount('كل', ['all', 'every', 'each', 'whole', 'both', 'any']),
  amount('بعض', ['some', 'one', 'part', 'a part', 'a few', 'certain']),
  amount('كلا', ['both']),
  amount('كلتا', ['both']),
  amount('أكثر', ['most', 'more']),

  word('particle', 'إن', ['indeed', 'truly', 'verily', 'surely', 'certainly', 'if', 'even if', 'that', 'though', 'even though'], { vowel: 'i', pronoun: true }),
  word('particle', 'أن', ['that', 'to', 'indeed', 'if'], { vowel: 'a', pronoun: true }),
  word('particle', 'كأن', ['as if', 'as though', 'like'], { pronoun: true }),
  word('particle', 'لكن', ['but', 'however', 'rather', 'yet', 'but rather'], { vowel: 'a', pronoun: true }),
  word('particle', 'لأن', ['because', 'since', 'for', 'as', 'so that', 'to'], { vowel: 'i', pronoun: true }),
  word('particle', 'لعل', ['perhaps', 'maybe', 'so that', 'may', 'hopefully'], { vowel: 'a', pronoun: true }),
  word('particle', 'ليت', ['if only', 'would that', 'i wish', 'wish'], { vowel: 'a', pronoun: true }),
  word('particle', 'لئن', ['if', 'surely if', 'indeed if']),
  word('particle', 'إذا', ['when', 'if', 'whenever']),
  word('particle', 'إذ', ['when', 'since', 'as', 'because', 'for']),
  word('particle', 'لو', ['if', 'even if', 'if only', 'were'], { vowel: 'a' }),
  word('particle', 'لولا', ['if not for', 'were it not for', 'had it not been for', 'why not']),
  word('particle', 'لما', ['when', 'after', 'once', 'since', 'why'], { vowel: 'a' }),
  word('particle', 'قد', ['indeed', 'already', 'has', 'have', 'had', 'may', 'might', 'has already', 'have already', 'had already', 'surely', 'certainly'], { vowel: 'a' }),
  word('particle', 'لقد', ['indeed', 'surely', 'certainly', 'truly', 'verily', 'already', 'has', 'have', 'had'], { vowel: 'a' }),
  word('particle', 'إنما', ['only', 'rather', 'indeed', 'merely', 'indeed only', 'only truly', 'but rather']),
  word('particle', 'كأنما', ['as if', 'as though']),
  word('particle', 'أما', ['as for', 'but as for']),
  word('particle', 'إما', ['either', 'or', 'whether']),
  word('particle', 'ثم', ['then', 'there'], { vowel: 'ua' }),
  word('particle', 'بل', ['rather', 'but', 'but rather', 'instead'], { vowel: 'a' }),
  word('particle', 'هل', ['do', 'does', 'did', 'is', 'are', 'was', 'were', 'has', 'have', 'will', 'should', 'can', 'would', 'shall'], { vowel: 'a' }),
  word('particle', 'كيف', ['how'], { vowel: 'a' }),
  word('particle', 'أين', ['where'], { vowel: 'a' }),
  word('particle', 'متى', ['when'], { vowel: 'a' }),
  word('particle', 'كم', ['how many', 'how much', 'how', 'many'], { vowel: 'a' }),
  word('particle', 'إلا', ['except', 'but', 'only', 'unless', 'if not', 'otherwise', 'except for', 'nothing but'], { vowel: 'i' }),
  word('particle', 'سوف', ['will', 'shall'], { vowel: 'a' }),
  word('particle', 'كما', ['as', 'just as', 'like', 'likewise'], { vowel: 'a' }),

  word('particle', 'ما', ['what', 'that which', 'whatever', 'which', 'that', 'those which', 'whichever', 'how', 'as long as'], { second: true }),
  word('negation', 'ما', NOT, { second: true }),
  word('particle', 'من', ['who', 'whoever', 'whomever', 'whom', 'he who', 'those who', 'one who', 'the one who', 'someone who', 'anyone who', 'those whom', 'one whom', 'whose', 'which', 'those'], { vowel: 'a', second: true }),
  word('particle', 'ماذا', ['what']),

  word('negation', 'لا', NOT, { second: true }),
  word('negation', 'لم', NOT, { vowel: 'a' }),
  word('negation', 'لن', NOT, { vowel: 'a' }),
  word('negation', 'ليس', NOT, { vowel: 'a' }),
  word('negation', 'غير', ['not', 'other than', 'non', 'un', 'without', 'except'], { vowel: 'a', pronoun: true }),

  word('particle', 'هذا', ['this', 'these'], { second: true }),
  word('particle', 'ذا', ['this', 'that', 'such'], { vowel: 'a' }),
  word('particle', 'هذه', ['this', 'these', 'it']),
  word('particle', 'هذان', ['these', 'these two']),
  word('particle', 'هذين', ['these', 'these two']),
  word('particle', 'ذلك', THAT),
  word('particle', 'ذاك', THAT),
  word('particle', 'تلك', THAT),
  word('particle', 'هؤلاء', ['these', 'those', 'these people', 'they']),
  word('particle', 'أولئك', ['those', 'these', 'those people', 'they']),

  word('subject', 'هو', ['he', 'it', 'him', 'this', 'that', 'which', 'who'], { vowel: 'u' }),
  word('subject', 'هي', ['she', 'it', 'they', 'her', 'this', 'which', 'who'], { vowel: 'i' }),
  word('subject', 'هم', ['they', 'them', 'who'], { vowel: 'u' }),
  word('subject', 'هن', ['they', 'them', 'who'], { vowel: 'u' }),
  word('subject', 'هما', ['they', 'both', 'they both', 'they two', 'both of them', 'the two of them', 'them'], { vowel: 'u' }),
  word('subject', 'أنا', ['i', 'me'], { vowel: 'a' }),
  word('subject', 'أنت', ['you'], { vowel: 'a' }),
  word('subject', 'أنتم', ['you', 'you all'], { vowel: 'a' }),
  word('subject', 'أنتما', ['you', 'you two', 'you both'], { vowel: 'a' }),
  word('subject', 'نحن', ['we', 'us'], { vowel: 'a' }),

  // Uncoloured hosts: the pronoun on them can be the English subject, as on إِنَّ.
  ...['سبحان', 'لبي', 'ويح', 'ويل', 'أي', 'إيا', 'سوى', 'حسب', 'رب'].map(
    text => word(undefined, text, [], { pronoun: true }),
  ),
]
  .slice()
  .sort((a, b) => b.text.length - a.text.length); // prettier-ignore

const NOT_WORDS = phrases(...NOT);
const particle = (at: [number, number], ...english: string[]) =>
  ({ role: 'particle', at, english: phrases(...english) }) as const;
const negation = (at: [number, number]) => ({ role: 'negation', at, english: NOT_WORDS }) as const;
const joined = (at: [number, number], ...english: string[]) =>
  ({ role: 'preposition', at, english: phrases(...english) }) as const;

/** Small words written as one, by the letters each keeps in it: لَوْلَا is "if" and "not". */
export const COMPOUNDS: Record<
  string,
  readonly { role: GrammarRole; at: readonly [number, number]; english: Phrases }[]
> = {
  لولا: [particle([0, 2], 'if'), negation([2, 4])],
  ألا: [particle([0, 1], 'that', 'to', 'so that'), negation([1, 3])],
  ئلا: [particle([0, 1], 'that'), negation([1, 3])],
  لكي: [joined([0, 1], 'so', 'in order'), particle([1, 3], 'that', 'to')],
  كلما: [
    { role: 'number', at: [0, 2], english: phrases('every', 'each') },
    particle([2, 4], 'time', 'time that'),
  ],
  هكذا: [joined([0, 2], 'like', 'in'), particle([2, 4], 'this', 'that')],
  كأنما: [joined([0, 1], 'as'), particle([1, 5], 'if', 'though')],
  هذان: [
    particle([0, 2], 'these', 'those'),
    { role: 'number', at: [2, 4], english: phrases('two') },
  ],
  هذين: [
    particle([0, 2], 'these', 'those'),
    { role: 'number', at: [2, 4], english: phrases('two') },
  ],
  // The doubled م stands for the "O" of يَا.
  اللهم: [particle([4, 5], 'o', 'oh')],
};

/** What stands on the article in الَّذِي "the one who", by its letters. */
export const RELATIVES: Record<
  string,
  readonly { role: GrammarRole; size: number; english: Phrases }[]
> = (() => {
  const who = (size: number, ...one: string[]) => {
    const words = ['who', 'whom', 'whose', 'that', 'which', 'what'];
    const all = [...one.flatMap(o => words.map(w => `${o} ${w}`)), ...one, ...words];
    return { role: 'particle', size, english: phrases(...all) } as const;
  };
  const many = { role: 'number', size: 2, english: phrases('ones', 'people') } as const;
  const two = { role: 'number', size: 2, english: phrases('two') } as const;
  return {
    ذي: [who(2, 'one', 'thing')],
    تي: [who(2, 'one', 'ones', 'thing', 'things')],
    ذين: [who(1), many],
    لذان: [who(2), two],
    لذين: [who(2), two],
    لتان: [who(2), two],
    لتين: [who(2), two],
    لاتي: [who(4, 'ones')],
    لائي: [who(4, 'ones')],
    لواتي: [who(5, 'ones')],
  };
})();

/** By first letter. A hamza is often left out, so أن and إن are found under a bare alef too. */
export const SMALL_WORDS: ReadonlyMap<string, readonly SmallWord[]> = (() => {
  const byFirst = new Map<string, SmallWord[]>();
  for (const small of words) {
    const first = small.text.charAt(0);
    for (const key of /[أإ]/.test(first) ? [first, 'ا'] : [first]) {
      byFirst.set(key, [...(byFirst.get(key) ?? []), small]);
    }
  }
  return byFirst;
})();

/** The small words that can follow another inside one written word: مِمَّا, فِيمَا, عَمَّنْ. */
export const SECOND_WORDS: readonly SmallWord[] = words.filter(small => small.second);

interface PronounEnglish {
  /** "his", "my": as good as proof, wherever it stands. */
  possessive: Phrases;
  /** "him", "me": the object of a verb or a preposition. */
  object: Phrases;
  /** "it", "you": object or subject alike, so its place in the gloss decides. */
  either: Phrases;
  /** "he", "I": only after a small word or a noun, never as the object of a verb. */
  subject: Phrases;
}

const pronoun = (
  possessive: string[],
  object: string[],
  either: string[],
  subject: string[],
): PronounEnglish => ({
  possessive: phrases(...possessive),
  object: phrases(...object),
  either: phrases(...either),
  subject: phrases(...subject),
});

const THEY_TWO = [
  'the two of them',
  'both of them',
  'two of them',
  'them both',
  'them two',
  'the two',
];

/** The attached pronouns, longest first. */
export const PRONOUNS: readonly { text: string; english: PronounEnglish }[] = [
  { text: 'هما', english: pronoun(['their', 'theirs'], ['them', ...THEY_TWO], ['both'], ['they', 'they two', 'they both']) },
  { text: 'كما', english: pronoun(['your', 'yours'], ['you two', 'you both', 'both of you'], ['you'], []) },
  { text: 'هم', english: pronoun(['their', 'theirs', 'whose'], ['them', 'themselves', 'whom'], [], ['they']) },
  { text: 'هن', english: pronoun(['their', 'theirs', 'whose'], ['them', 'themselves', 'whom'], [], ['they']) },
  { text: 'كم', english: pronoun(['your', 'yours'], ['yourselves', 'you all', 'all of you'], ['you'], []) },
  { text: 'كن', english: pronoun(['your', 'yours'], ['yourselves', 'you all'], ['you'], []) },
  { text: 'ها', english: pronoun(['her', 'hers', 'its', 'their', 'theirs', 'whose'], ['them', 'herself', 'itself', 'themselves', 'which', 'whom'], ['it'], ['she', 'they']) },
  { text: 'نا', english: pronoun(['our', 'ours'], ['us', 'ourselves'], [], ['we']) },
  { text: 'ني', english: pronoun(['my'], ['me', 'myself'], [], ['i']) },
  { text: 'ه', english: pronoun(['his', 'its', 'their', 'whose'], ['him', 'himself', 'itself', 'them', 'whom', 'which'], ['it'], ['he', 'they']) },
  { text: 'ك', english: pronoun(['your', 'yours'], ['yourself'], ['you'], []) },
  { text: 'ي', english: pronoun(['my', 'mine'], ['me', 'myself'], [], ['i']) },
]; // prettier-ignore

/** What a last kasra stands for where the ي is left out: رَبِّ "my Lord", فَاعْبُدُونِ "worship Me". */
export const MY = phrases('my', 'me');

/** Who a present-tense verb's opening letter stands for, with no ending after it. */
export const PRESENT_SUBJECT: Record<string, Phrases> = {
  ي: phrases('he', 'it'),
  ت: phrases('she', 'it', 'you', 'they'),
  أ: phrases('i'),
  آ: phrases('i'),
  ن: phrases('we'),
};
/** Who is told to, by the verb's opening letter: لِيَنْظُرْ "let him look". */
export const COMMANDED: Record<string, Phrases> = {
  ي: phrases('him', 'it', 'he', 'one'),
  ت: phrases('her', 'it', 'you', 'she'),
  ن: phrases('us', 'we'),
  أ: phrases('me', 'i'),
  many: phrases('them', 'they', 'you'),
};
/**
 * Who the past tense is about when nothing else is added: كَتَبَ "he wrote". Not "they",
 * though a gloss may say so before a plural subject: قَالَ النَّاسُ "they said, the people".
 */
export const HE = phrases('he', 'it');
/** What a verb says when its subject is left out: كُتِبَ "it was written". */
export const PASSIVE = phrases(
  'was', 'were', 'is', 'are', 'am', 'be', 'been', 'being', 'has been', 'have been', 'had been',
); // prettier-ignore
/** What the accusative says of how, when or why: لَيْلًا "at night", خَوْفًا "in fear". */
export const ADVERB = phrases(
  'in', 'as', 'for', 'at', 'on', 'by', 'with', 'out of', 'from', 'while',
); // prettier-ignore
/** What it says of someone who is doing something: قَائِمًا "while standing". */
export const WHILE = phrases('while');
/** What إِذْ points to in حِينَئِذٍ, and what مَا asks in لِمَ. */
export const THAT_TIME = phrases('that');
export const WHAT = phrases('what');
export const I = phrases('i');
export const WE = phrases('we');
export const YOU = phrases('you', 'you all', 'all of you');
export const YOU_TWO = phrases('you two', 'you both', 'both of you', 'you');
export const THEY = phrases('they', 'they all');
export const SHE = phrases('she', 'it', 'they');
export const THEY_BOTH = phrases(
  'they two',
  'they both',
  'the two of them',
  'both of them',
  'they',
  'both',
);
export const TWO = phrases('two', 'both', 'pair of');

/**
 * Nouns that open with a kasra on what looks like a preposition: لِسَان "tongue",
 * بِلَاد "lands". Their "of" or "in" belongs to the phrase, not to the letter.
 */
export const NOT_A_PREPOSITION =
  /^(?:بلاد|بناء|بداي|بساط|بضاع|بشار[ةت]|بحار|بغال|بقاع|بطان[ةت]|بدع$|لسان|لباس|لقا[ءئؤ]|لحاف|لواء|لجام|لثة|لذي)/;
