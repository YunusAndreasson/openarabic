import { rootId } from '@/__tests__/helpers/ids';
import { Colors } from '@/constants/colors';
import type { Article } from '@/types/articles.types';
import * as coloring from '@/utils/arabicGrammar/coloring';
import { ReaderWords } from '@/utils/readerWords';

type Sentences = NonNullable<Article['article_sentences']>;

const word = (id: number, position: number, root: number) => ({
  id,
  position,
  root_id: rootId(root),
  word_form: 'وَالْبَيْتِ',
  english: 'and the house',
});

const sentences = [
  { id: 20, position: 2, sentence_words: [word(3, 0, 8), word(4, 1, 7)] },
  { id: 10, position: 1, sentence_words: [word(2, 1, 7), word(1, 0, 7)] },
  { id: 30, position: 3, sentence_words: [] },
] as unknown as Sentences;

let colorWord: jest.SpyInstance;
beforeEach(() => {
  colorWord = jest.spyOn(coloring, 'computeColoredSegments');
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('colours a sentence when it is asked for, once, and leaves the others', () => {
  const words = new ReaderWords(sentences, Colors.dark);
  expect(words.size).toBe(2);
  expect(words.has(30)).toBe(false);
  expect(colorWord).not.toHaveBeenCalled();

  const first = words.get(10);
  expect(first?.map(({ id }) => id)).toEqual([1, 2]);
  expect(first?.[0]?.coloredSegments?.length).toBeGreaterThan(1);
  expect(colorWord).toHaveBeenCalledTimes(2);

  expect(words.get(10)).toBe(first);
  expect(words.get(99)).toBeUndefined();
  expect(colorWord).toHaveBeenCalledTimes(2);
});

test('knows every root of the text without colouring it', () => {
  expect(new ReaderWords(sentences, Colors.dark).rootIds()).toEqual([7, 8]);
  expect(colorWord).not.toHaveBeenCalled();
});

test('colours the rest a sentence at a time from the top, until it is stopped', () => {
  jest.useFakeTimers();
  const words = new ReaderWords(sentences, Colors.dark);
  const stop = words.colorAhead();
  expect(colorWord).not.toHaveBeenCalled();

  jest.runOnlyPendingTimers();
  expect(colorWord).toHaveBeenCalledTimes(2);
  stop();
  jest.runAllTimers();
  expect(colorWord).toHaveBeenCalledTimes(2);

  words.colorAhead();
  jest.runAllTimers();
  expect(colorWord).toHaveBeenCalledTimes(4);
});
