import type { ArticleSentence } from '@/types/articles.types';
import type { SentenceWord, StudyWord } from '@/types/vocabulary.types';
import { isRemembered, countWords, knownWords, notesForText } from '@/utils/wordNotes';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-29T12:00:00Z');
const NOBODY = knownWords([], NOW);
const NONE: ReadonlySet<number> = new Set();

let nextId = 1;
const word = (
  word_form: string,
  english: string,
  root_id: number,
  type = 'noun',
  letters = word_form,
  meaning = english,
): SentenceWord =>
  ({
    id: nextId++,
    word_form,
    english,
    root_id,
    position: nextId,
    sentence_id: 0,
    root: { id: root_id, letters, meaning },
    word_type: { id: 1, name: type },
  }) as SentenceWord;

const sentence = (id: number, words: SentenceWord[]): ArticleSentence =>
  ({
    id,
    position: id,
    arabic: words.map(item => item.word_form).join(' '),
    english: '',
    sentence_words: words,
  }) as ArticleSentence;

const studied = (
  root_id: number,
  { stability = 30, daysAgo = 1, state = 2, letters = 'كِتَاب', meaning = 'book' } = {},
): StudyWord =>
  ({
    root_id,
    fsrs_state: state,
    fsrs_stability: stability,
    fsrs_difficulty: 5,
    fsrs_reps: 4,
    fsrs_last_review: new Date(NOW - daysAgo * DAY).toISOString(),
    root: { id: root_id, letters, meaning },
  }) as StudyWord;

const formsOf = (notes: ReturnType<typeof notesForText>, id: number) =>
  notes.bySentence.get(id)?.map(({ word_form }) => word_form);

describe('what a reader remembers', () => {
  it('is a word that holds, and was seen lately enough to still be there', () => {
    expect(isRemembered(studied(1), NOW)).toBe(true);
  });

  it('is not a word saved, still being learned, or barely holding', () => {
    expect(isRemembered(studied(1, { state: 0 }), NOW)).toBe(false);
    expect(isRemembered(studied(1, { state: 3 }), NOW)).toBe(false);
    expect(isRemembered(studied(1, { stability: 2 }), NOW)).toBe(false);
  });

  it('is not a word left so long that it is probably gone', () => {
    expect(isRemembered(studied(1, { stability: 6, daysAgo: 400 }), NOW)).toBe(false);
  });
});

describe('the notes under a text', () => {
  it('leave out the small words, in reading order', () => {
    const text = [
      sentence(1, [
        word('كِتَاب', 'a book', 1),
        word('فِي', 'in', 2, 'preposition'),
        word('بَيْت', 'a house', 3),
      ]),
    ];
    expect(formsOf(notesForText(text, NOBODY, NONE), 1)).toEqual(['كِتَاب', 'بَيْت']);
  });

  it('follow the sentence when the words were stored in another order', () => {
    const [book, house] = [word('كِتَاب', 'a book', 1), word('بَيْت', 'a house', 3)];
    const text = [{ ...sentence(1, [house, book]), arabic: 'كِتَاب بَيْت' }];
    expect(formsOf(notesForText(text, NOBODY, NONE), 1)).toEqual(['كِتَاب', 'بَيْت']);
  });

  it('explain a word once, and again only with another meaning', () => {
    const text = [
      sentence(1, [word('نَفْسَهُ', 'himself', 1)]),
      sentence(2, [word('نَفْسَهُ', 'himself', 1)]),
      sentence(3, [word('النَّفْس', 'the soul', 1)]),
      sentence(4, [word('نَفْسَكَ', 'your soul', 1)]),
    ];
    const notes = notesForText(text, NOBODY, NONE);
    expect([1, 2, 3, 4].map(id => formsOf(notes, id)?.length)).toEqual([1, 0, 1, 0]);
    expect(notes).toMatchObject({ bare: 2, words: 1, known: 0 });
  });

  it('go for a word that is remembered, and for one the reader says they know', () => {
    const text = [sentence(1, [word('كِتَاب', 'a book', 1), word('بَيْت', 'a house', 3)])];
    const known = knownWords([studied(1)], NOW);
    expect(formsOf(notesForText(text, known, NONE), 1)).toEqual(['بَيْت']);
    expect(notesForText(text, known, new Set([3]))).toMatchObject({ bare: 1, words: 2, known: 2 });
    expect(countWords(text, known, NONE)).toEqual({ words: 2, known: 1 });
  });

  it('count one word stored twice in the dictionary as the same word', () => {
    const seed = [sentence(1, [word('نَوَاهُ', 'its seeds', 9, 'noun', 'نَوَاةٌ', 'seed')])];
    const known = knownWords([studied(1, { letters: 'نَوَاة', meaning: 'a seed' })], NOW);
    expect(formsOf(notesForText(seed, known, NONE), 1)).toEqual([]);
  });

  it('keep the note where only the letters agree', () => {
    const known = knownWords([studied(1, { letters: 'عِلْم', meaning: 'knowledge' })], NOW);
    const flag = [sentence(1, [word('عَلَم', 'a flag', 9)])];
    expect(formsOf(notesForText(flag, known, NONE), 1)).toEqual(['عَلَم']);
    const knew = [sentence(1, [word('عَلِمَ', 'he gained knowledge', 9)])];
    expect(formsOf(notesForText(knew, known, NONE), 1)).toEqual(['عَلِمَ']);
  });

  it('list the unknown words that come more than once, the most used first', () => {
    const text = [
      sentence(1, [word('بَيْت', 'house', 3), word('كِتَاب', 'book', 1), word('قَلَم', 'pen', 4)]),
      sentence(2, [word('بَيْت', 'house', 3), word('كِتَاب', 'book', 1), word('بَاب', 'door', 5)]),
      sentence(3, [word('كِتَاب', 'book', 1), word('بَاب', 'door', 5)]),
    ];
    const { recurring } = notesForText(text, NOBODY, new Set([5]));
    expect(recurring.map(({ root_id }) => root_id)).toEqual([1, 3]);
  });

  it('note a name, and leave it out of the words to learn', () => {
    const name = [word('حَنْظَلَة', 'Hanzala', 1, 'proper noun'), word('بَاب', 'door', 2)];
    const notes = notesForText([sentence(1, name), sentence(2, name)], NOBODY, NONE);
    expect(formsOf(notes, 1)).toEqual(['حَنْظَلَة', 'بَاب']);
    expect(notes.recurring.map(({ root_id }) => root_id)).toEqual([2]);
  });

  it('list a word once when the dictionary has it as one and as many', () => {
    const verses = [word('آيَات', 'verses', 1), word('آيَة', 'verse', 2), word('بَاب', 'door', 3)];
    const text = [sentence(1, verses), sentence(2, verses)];
    const { recurring } = notesForText(text, NOBODY, new Set());
    expect(recurring.map(({ root_id }) => root_id)).toEqual([1, 3]);
  });

  it('explain a name once when the dictionary has it twice', () => {
    const text = [sentence(1, [word('عُمَيْرٍ', 'Umair', 1)]), sentence(2, [word('عُمَيْرٌ', 'Umair', 2)])];
    const { bySentence } = notesForText(text, NOBODY, new Set());
    expect([...bySentence.values()].map(notes => notes.length)).toEqual([1, 0]);
  });
});
