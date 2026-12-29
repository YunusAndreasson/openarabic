/**
 * English grammar written inside a word: the "-s" of "hearts", the "-er" of "greater"
 * and of "believer", the "him" of "himself". Arabic has a part of its own for each.
 */
import { type Gloss, isGrammarOnly, phrases, type Span } from './gloss';

const list = (words: string) => new Set(words.split(' '));

/** They end in "s" without being a plural. */
const NOT_PLURAL = list(
  'always perhaps sometimes besides towards afterwards upwards downwards backwards forwards whereas ' +
    'was has does goes says yes his hers its theirs yours ours as is this thus news regardless ' +
    'moses abbas anas ilyas firas jassas qays khawas nawas',
); // prettier-ignore
/** They end in "er" or "or" without naming who does something. */
const NOT_DOER = list(
  'father mother brother sister daughter water matter other another rather whether together never ever forever ' +
    'however whenever wherever whoever whatever after under over order number letter power prayer ' +
    'silver manner offer answer winter summer dinner finger shoulder corner river leather weather ' +
    'favor honor error terror horror color floor door poor neighbor labor humor minor major anger ' +
    'danger hunger fever paper chapter character master proper bitter clever eager tender sober ' +
    'former latter upper inner outer lower either neither further better greater larger later sooner ' +
    'consider remember wonder wander gather enter suffer differ hinder utter center quarter anchor ' +
    'cover discover recover deliver bother linger tremor splendor slander disaster monster feather ' +
    'layer flower tower shower lower longer stronger older younger tether mirror armor vapor nor for ' +
    'per or her your super supper copper pepper ladder camphor amber timber cloister barrier barter ' +
    'soldier author earlier nasser closer nearer easier heavier higher deeper wider harder lighter alter falter flatter shatter',
); // prettier-ignore
const NOT_DEGREE = list(
  'other another ever never whoever whenever wherever whatever however after over under matter order ' +
    'father mother brother together rather prayer water either neither number letter power answer ' +
    'anger offer chest guest harvest rest honest interest west priest forest manifest test nest ' +
    'modest hereafter foreigner daughter sister brother request protest digest arrest invest messenger master manner river finger proper former',
); // prettier-ignore

const SUBJECT = /^(?:i|he|she|it|we|you|they)$/;
const MORE = phrases('more', 'most');
const WHO = phrases(
  'one who', 'ones who', 'those who', 'someone who', 'anyone who', 'person who', 'people who',
  'man who', 'men who', 'he who',
); // prettier-ignore
const ONE = phrases('one', 'person', 'someone', 'somebody');
const ASK = phrases(
  'seek', 'seeks', 'sought', 'seeking', 'ask for', 'asks for', 'asked for', 'asking for', 'ask', 'asks',
  'asked', 'asking', 'request', 'requests', 'requested', 'requesting',
); // prettier-ignore
const INDEFINITE = phrases('a', 'an', 'some', 'any');
/** "anything", "someone": what the tanwīn adds to "thing" and "one". */
const ANY_ONE = /^(any|some)(?:thing|one|body|times)$/;
/** "one day" says no more than "a day". */
const TIMES = /^(?:day|night|time|year|hour|morning|evening|month|week)$/;

/** Letters at the end of a word, not counting the `after` that follow them. */
const ending = (gloss: Gloss, index: number, size: number, after = 0): Span | undefined => {
  const token = gloss.tokens[index];
  if (!token) return undefined;
  const length = token.end - token.start - after;
  return gloss.takeLetters(index, length - size, length);
};

/** Whether the gloss has a verb with its subject before the word at `index`. */
const isSaidOf = (gloss: Gloss, index: number) =>
  gloss.tokens.slice(0, index).some(token => SUBJECT.test(token.word));

/** Where a plural shows in English: the "s" of "believers", the "es" of "excesses". */
export function claimPlural(gloss: Gloss): Span | undefined {
  for (let i = 0; i < gloss.tokens.length; i++) {
    const word = gloss.word(i);
    if (i < gloss.opening && word !== 'ones') continue;
    // "one who deceives", "the length of days": the noun came before.
    if (i > gloss.opening && /^(?:of|who|that|which|for|in|to|from|with)$/.test(word)) {
      return undefined;
    }
    if (/^(?:who|that|which|what|he|she|it)$/.test(gloss.word(i - 1))) return undefined;
    if (gloss.tokens[i]?.hyphened || NOT_PLURAL.has(word)) continue;
    if (!/^\p{L}{3,}s$/u.test(word) || /(?:ss|us|is|ous|'s)$/.test(word)) continue;
    const found = ending(gloss, i, /(?:ss|x|ch|sh)es$/.test(word) ? 2 : 1);
    if (found) return found;
  }
  return undefined;
}

/** "more" and "most", or the "-er" and "-est" that say the same. */
export function claimDegree(gloss: Gloss): Span | undefined {
  const word = gloss.claim(MORE);
  if (word) return word;
  for (let i = gloss.opening; i < gloss.tokens.length; i++) {
    const degree = /^(?:\p{L}{2,}|b)(er|est)$/u.exec(gloss.word(i))?.[1];
    if (!degree || NOT_DEGREE.has(gloss.word(i)) || isSaidOf(gloss, i)) continue;
    return ending(gloss, i, degree.length);
  }
  return undefined;
}

/** Who does it, in a noun: "one who", the "-er" of "believer", the "-ing" of "sitting". */
export function claimDoer(gloss: Gloss): Span | undefined {
  const who = gloss.claim(WHO);
  if (who) return who;
  if (isSaidOf(gloss, gloss.tokens.length)) return undefined;
  for (let i = gloss.opening; i < gloss.tokens.length; i++) {
    const word = gloss.word(i);
    const plural = word.endsWith('s') ? 1 : 0;
    const one = plural ? word.slice(0, -1) : word;
    if (one === 'liar') return ending(gloss, i, 2, plural);
    if (/^\p{L}{3,}(?:er|or)$/u.test(one) && !NOT_DOER.has(one)) return ending(gloss, i, 2, plural);
  }
  const ones = gloss.tokens.findIndex(token => token.word === 'ones');
  if (ones >= 0) return gloss.takeLetters(ones, 0, 3);
  const one = gloss.claim(ONE);
  if (one) return one;
  for (let i = gloss.opening; i < gloss.tokens.length; i++) {
    const word = gloss.word(i);
    if (
      /^\p{L}{3,}ing$/u.test(word) &&
      !/(?:thing|willing|living|morning|evening|^(?:spr|str|br)ing)$/.test(word)
    ) {
      return ending(gloss, i, 3);
    }
  }
  return undefined;
}

/** They end in "ed" without having been done. */
const NOT_DONE = list(
  'need indeed seed speed bed red hundred sacred naked wicked breed feed exceed proceed succeed heed deed ' +
    'creed greed weed shed beloved kindred hatred biped ragged rugged crooked learned aged minded',
); // prettier-ignore
/** They are the verb itself with an "n" to it. */
const DONE_WITH_N = list(
  'known unknown given forgiven taken mistaken driven thrown seen drawn shown grown blown sown risen',
);

/** What was done to something: the "-ed" of "mentioned", the "-n" of "known". */
export function claimDone(gloss: Gloss): Span | undefined {
  if (gloss.tokens.some(token => token.word === 'not')) return undefined;
  for (let i = gloss.opening; i < gloss.tokens.length; i++) {
    const word = gloss.word(i);
    if (isSaidOf(gloss, i) || gloss.tokens[i]?.hyphened) continue;
    if (/^\p{L}{2,}ed$/u.test(word) && !NOT_DONE.has(word)) return ending(gloss, i, 2);
    if (DONE_WITH_N.has(word)) return ending(gloss, i, 1);
  }
  return undefined;
}

/** They end in "ly" without saying how. */
const NOT_ADVERB = list(
  'family ally only holy early ugly lonely friendly daily reply supply assembly lovely likely silly',
);

/** How it was done: the "-ly" of "secretly", which the accusative says of سِرًّا. */
export function claimManner(gloss: Gloss): Span | undefined {
  const last = gloss.tokens.length - 1;
  const word = gloss.word(last);
  return /^\p{L}{3,}ly$/u.test(word) && !NOT_ADVERB.has(word) ? ending(gloss, last, 2) : undefined;
}

export const claimAsking = (gloss: Gloss): Span | undefined => gloss.claim(ASK);

/** What the tanwīn says: the "a" of "a man", the "some" of "some water", the "any" of "anything". */
export function claimIndefinite(gloss: Gloss): Span | undefined {
  const article = gloss.claim(INDEFINITE, 0, gloss.opening);
  if (article) return article;
  const last = gloss.tokens.length - 1;
  const any = ANY_ONE.exec(gloss.word(last))?.[1];
  if (any) return gloss.takeLetters(last, 0, any.length);
  const { opening } = gloss;
  return TIMES.test(gloss.word(opening)) && gloss.word(opening - 1) === 'one'
    ? gloss.claim(ONE, opening - 1, opening)
    : undefined;
}

/** The "him" of "himself", where Arabic writes "his self": نَفْسُهُ. */
export function claimSelf(gloss: Gloss, isPronoun: (word: string) => boolean): Span | undefined {
  for (let i = 0; i < gloss.tokens.length; i++) {
    const pronoun = /^(\p{L}{2,4})sel(?:f|ves)$/u.exec(gloss.word(i))?.[1];
    if (pronoun && isPronoun(pronoun)) return gloss.takeLetters(i, 0, pronoun.length);
  }
  return undefined;
}

/** Words that change more than their last letter: "better" is "good", "eldest" is "old". */
const IRREGULAR: Record<string, string> = {
  bett: 'good',
  b: 'good',
  furth: 'far',
  farth: 'far',
  eld: 'old',
  li: 'lie',
  tru: 'true',
  ti: 'tie',
  stor: 'store',
};
/** What is left when "-er" or "-ing" pushed a silent "e" out: "believ", "narrat", "requir". */
const SILENT_E =
  /(?:[vzu]|[^s]c|[^aeiou][sl]|[aeiou]s|[rd]g|[^aeo]at|[^aeo](?:id|ud|ir)|ag|chang|veng|cit|vit|[Cc]reat|ib|ig|ik|[^o]u[rt]|[^aeou]in|[gc]re)$/;
const NO_SILENT_E = /(?:ss|ll|rl)$/;
/** One vowel and one consonant: "mak", "writ", "rid". Doubled, they had no "e": "runn". */
const SHORT = /^[^aeiou]*[aeiou][bcdfgklmnpt]$/;

/** A word whose ending was taken off, as it is written alone: "easi" + "-er" is "easy". */
export function withoutEnding(stem: string, taken: string): string {
  const irregular = IRREGULAR[stem.toLowerCase()];
  if (irregular) return irregular;
  if (/^e?s$/.test(taken)) {
    // "duties", "wives" and "halves", but "lies", "sleeves" and "motives".
    return stem
      .replace(/(?<=\p{L}{2})ie$/u, 'y')
      .replace(/(\bwi|\bli|\bkni|midwi)ve$/, '$1fe')
      .replace(/(\bthie|sel|hal|cal|wol|\blea|\bloa)ve$/, '$1f');
  }
  if (taken === 'n' || taken === 'ly') return stem.replace(/i$/, 'y');
  if (/[^aeiou]i$/.test(stem)) return stem.replace(/i$/, 'y');
  // "bigger" and "winner", but "teller" and "passer".
  if (/(?:([bdgmnprt])\1|troll)$/.test(stem)) return stem.slice(0, -1);
  const silent = SILENT_E.test(stem) && !NO_SILENT_E.test(stem);
  return silent || SHORT.test(stem) ? `${stem}e` : stem;
}

const HIMSELF = phrases(
  'himself', 'herself', 'itself', 'themselves', 'yourself', 'yourselves', 'myself', 'ourselves',
  'each other', 'one another', 'together',
); // prettier-ignore
/** "he washed himself", "they love one another": what the added ت says of اغْتَسَلَ, يَتَحَابُّونَ. */
export const claimHimself = (gloss: Gloss): Span | undefined => gloss.claim(HIMSELF);

const MADE = phrases(
  'made', 'make', 'makes', 'making', 'caused', 'causes', 'cause', 'call', 'calls', 'called',
  'declare', 'declares', 'declared', 'consider', 'considers', 'considered',
); // prettier-ignore
/** What follows is a thing done, not a thing brought about: "he calls to prayer", "he made a mistake". */
const NOT_MADE = /^(?:\w+ (?:to|for|out|upon|up)|ma[dk]\w* an?)$/;
/** "he made clear": what the doubled letter of بَيَّنَ adds to "clear", which has to be there. */
export function claimMade(gloss: Gloss): Span | undefined {
  const at = gloss.tokens.findIndex((token, i) => gloss.isFree(i) && MADE.has(token.word));
  const rest = gloss.tokens.slice(at + 1).some(token => !isGrammarOnly(token.word));
  return at >= 0 && rest && !NOT_MADE.test(`${gloss.word(at)} ${gloss.word(at + 1)}`)
    ? gloss.claim(MADE, at, at + 1)
    : undefined;
}
