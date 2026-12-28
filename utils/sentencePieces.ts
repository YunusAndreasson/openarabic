/**
 * One thing drawn on a sentence's line: a word, or a part of the stored
 * sentence that has no word of its own.
 */
export interface SentencePiece<Word> {
  /** Place in the sentence. */
  position: number;
  /** What a tap opens. Without one the text is only read. */
  word?: Word;
  text: string;
  /** Punctuation that stays with the text, in reading order. */
  before: string;
  after: string;
}

type UnplacedPiece<Word> = Omit<SentencePiece<Word>, 'position'>;

interface Token {
  before: string;
  text: string;
  after: string;
}

/** Some tokens and the words that spell them. Either side can be empty. */
interface Group {
  tokens: number;
  words: number;
  matched: number;
}

/** Marks and tatweel: they don't decide whether two spellings are one word. */
const MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
/** Letters, digits and the one-character honorifics. All the rest is punctuation. */
const TEXT = /[\p{L}\p{M}\p{N}\u0640\uFD40-\uFD4F\uFDFA-\uFDFF]/u;
const OPENING = /[﴿([{«“‘]/u;
const QUOTE = /["']/u;
/** A word can be a phrase of five (below 0), and a word can be stored as its parts. */
const EXTRA_PARTS = [0, 1, -1, 2, -2, 3, -3, -4];
/** With less than this share of their letters in it, the words are another sentence's. */
const SAME_SENTENCE = 0.6;

const SPELLINGS: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ى: 'ي',
  ی: 'ي',
  ئ: 'ي',
  ؤ: 'و',
  ة: 'ه',
};

/** The bare letters, one spelling each. ﷺ is spelled out, as some texts do. */
const bareLetters = (text: string): string =>
  text
    .replace(/[\uFDFA-\uFDFF]/gu, sign => sign.normalize('NFKD'))
    .replace(MARKS, '')
    .replace(/[^\p{L}\p{N}\uFD40-\uFD4F\uFDFF]/gu, '')
    .replace(/[أإآٱىیئؤة]/gu, letter => SPELLINGS[letter] ?? letter);

/** The stored sentence, cut where a space or a punctuation mark ends a word. */
function readTokens(arabic: string): Token[] {
  const tokens: Token[] = [];
  const characters = Array.from(arabic);
  let current: Token | undefined;
  let before = '';
  characters.forEach((character, index) => {
    if (TEXT.test(character)) {
      if (!current) {
        current = { before, text: '', after: '' };
        tokens.push(current);
        before = '';
      }
      current.text += character;
      return;
    }
    current = undefined;
    if (/\s/u.test(character)) return;
    const startsWord =
      QUOTE.test(character) && (index === 0 || /\s/u.test(characters[index - 1] ?? ''));
    const previous = tokens.at(-1);
    if (OPENING.test(character) || startsWord || !previous) before += character;
    else previous.after += character;
  });
  return tokens;
}

/** How many letters two spellings share, in order. */
function sharedLetters(a: string, b: string): number {
  if (a === b) return a.length;
  let row = new Array<number>(b.length + 1).fill(0);
  for (const letter of a) {
    const next = [0];
    for (let j = 1; j <= b.length; j++) {
      next.push(
        letter === b[j - 1] ? (row[j - 1] ?? 0) + 1 : Math.max(row[j] ?? 0, next[j - 1] ?? 0),
      );
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

/** The next tokens and words that hold exactly the same letters. */
function sameLetters(
  tokens: readonly string[],
  words: readonly string[],
  token: number,
  word: number,
): Group | null {
  let a = tokens[token];
  let b = words[word];
  // A dash has no letters. It is a part of its own, without a word.
  if (a === '') return { tokens: 1, words: 0, matched: 0 };
  const group = { tokens: 1, words: 1, matched: 0 };
  while (a && b && a !== b) {
    if (b.startsWith(a)) a += tokens[token + group.tokens++] || ' ';
    else if (a.startsWith(b)) b += words[word + group.words++] ?? ' ';
    else return null;
  }
  return a && b ? { ...group, matched: a.length } : null;
}

/** Pairs them in order, with the most letters in common, and leaves the rest unpaired. */
function pairByLikeness(tokens: readonly string[], words: readonly string[]): Group[] {
  const width = words.length + 1;
  const score = new Array<number>((tokens.length + 1) * width).fill(0);
  const choice = new Array<Group | undefined>(score.length);
  for (let i = tokens.length; i >= 0; i--) {
    for (let j = words.length; j >= 0; j--) {
      const consider = (group: Group, gain: number) => {
        const total = gain + (score[(i + group.tokens) * width + j + group.words] ?? 0);
        const at = i * width + j;
        if (choice[at] && total <= (score[at] ?? 0)) return;
        score[at] = total;
        choice[at] = group;
      };
      if (i < tokens.length) consider({ tokens: 1, words: 0, matched: 0 }, 0);
      if (j < words.length) consider({ tokens: 0, words: 1, matched: 0 }, 0);
      if (i === tokens.length || j === words.length) continue;
      // The smallest groups first: they win a tie.
      for (const extra of EXTRA_PARTS) {
        const group = {
          tokens: 1 + Math.max(0, -extra),
          words: 1 + Math.max(0, extra),
          matched: 0,
        };
        if (i + group.tokens > tokens.length || j + group.words > words.length) continue;
        const parts = tokens.slice(i, i + group.tokens);
        if (parts.includes('')) continue;
        const a = parts.join('');
        const b = words.slice(j, j + group.words).join('');
        // Too unlike in length to share enough letters.
        if (3 * Math.min(a.length, b.length) <= a.length + b.length && a !== b) continue;
        group.matched = sharedLetters(a, b);
        const gain = 3 * group.matched - a.length - b.length;
        if (gain > 0) consider(group, gain);
      }
    }
  }
  const groups: Group[] = [];
  for (let i = 0, j = 0; i < tokens.length || j < words.length;) {
    const group = choice[i * width + j];
    if (!group) break;
    groups.push(group);
    i += group.tokens;
    j += group.words;
  }
  return groups;
}

/**
 * Which words spell which tokens. Nearly every sentence is the same letters on
 * both sides, so the costly comparison only sees what is left between the ends.
 */
function pairWords(tokens: readonly string[], words: readonly string[]): Group[] {
  const start: Group[] = [];
  let token = 0;
  let word = 0;
  while (token < tokens.length) {
    const group = sameLetters(tokens, words, token, word);
    if (!group) break;
    start.push(group);
    token += group.tokens;
    word += group.words;
  }
  const end: Group[] = [];
  let lastToken = tokens.length;
  let lastWord = words.length;
  while (lastToken > token && lastWord > word && tokens[lastToken - 1] === words[lastWord - 1]) {
    end.unshift({ tokens: 1, words: 1, matched: words[--lastWord]?.length ?? 0 });
    lastToken--;
  }
  return [
    ...start,
    ...pairByLikeness(tokens.slice(token, lastToken), words.slice(word, lastWord)),
    ...end,
  ];
}

/**
 * A sentence as it is written, with its words in place.
 *
 * The words are stored on their own, without the sentence's punctuation, and in
 * some sentences a word that comes twice was stored once. Drawing the words
 * alone lost the commas, the question marks and the ﴿ ﴾ round a verse, and now
 * and then a part of the sentence that its translation still has. The stored
 * sentence fills that in and decides the order: its punctuation goes to the
 * word it stands by, and a part without a word is drawn as text, or as the same
 * word again where it is one.
 *
 * Where the words belong to another sentence, the stored one is shown alone:
 * it is the one that was translated.
 */
export function sentencePieces<Word extends { word_form: string }>(
  words: readonly Word[],
  arabic: string,
): SentencePiece<Word>[] {
  return arrange(words, arabic).map((piece, position) => ({ ...piece, position }));
}

function arrange<Word extends { word_form: string }>(
  words: readonly Word[],
  arabic: string,
): UnplacedPiece<Word>[] {
  // A row can hold a comma, a dash or nothing.
  const real = words.filter(word => bareLetters(word.word_form));
  const asPiece = (word: Word): UnplacedPiece<Word> => ({
    word,
    text: word.word_form,
    before: '',
    after: '',
  });
  const tokens = readTokens(arabic);
  if (!tokens.length) return real.map(asPiece);

  const spelled = tokens.map(token => bareLetters(token.text));
  const letters = real.map(word => bareLetters(word.word_form));
  const groups = pairWords(spelled, letters);
  const matched = groups.reduce((sum, group) => sum + group.matched, 0);
  if (!real.length || matched < SAME_SENTENCE * letters.join('').length) {
    return tokens.map(token => ({ ...token }));
  }

  const pieces: UnplacedPiece<Word>[] = [];
  let before = '';
  const add = (added: UnplacedPiece<Word>[], source: readonly Token[]) => {
    before += source.map(part => part.before).join('');
    const after = source.at(-1)?.after ?? '';
    const first = added[0];
    if (first) {
      if (!first.text.startsWith(before)) first.before = before + first.before;
      before = '';
      pieces.push(...added);
    }
    const last = pieces.at(-1);
    if (after && last && !last.text.endsWith(after)) last.after += after;
  };

  let token = 0;
  let word = 0;
  for (let at = 0; at < groups.length;) {
    const group = groups[at];
    if (group?.matched) {
      add(
        real.slice(word, word + group.words).map(asPiece),
        tokens.slice(token, token + group.tokens),
      );
      token += group.tokens;
      word += group.words;
      at++;
      continue;
    }
    // What stands unpaired between two pairs. Words there are another wording of
    // the tokens, so only one of the two is shown: the words, unless they fall short.
    const firstToken = token;
    const firstWord = word;
    for (; at < groups.length && !groups[at]?.matched; at++) {
      token += groups[at]?.tokens ?? 0;
      word += groups[at]?.words ?? 0;
    }
    const left = tokens.slice(firstToken, token);
    const size = (list: readonly string[]) => list.join('').length;
    if (
      word > firstWord &&
      3 * size(letters.slice(firstWord, word)) >= 2 * size(spelled.slice(firstToken, token))
    ) {
      add(real.slice(firstWord, word).map(asPiece), left);
      continue;
    }
    for (const part of left) {
      const same = real[letters.indexOf(bareLetters(part.text))];
      add([same ? asPiece(same) : { ...part, before: '', after: '' }], [part]);
    }
  }
  return pieces;
}
