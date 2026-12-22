import { describe, expect, test } from '@jest/globals';

import { getWordParts } from '@/utils/wordParts';

const part = (text: string, color: string) => ({
  key: text,
  text,
  color,
  type: 'root' as const,
});

describe('getWordParts', () => {
  test('pairs each Arabic part with the English in its colour, in reading order', () => {
    const parts = getWordParts(
      [part('وَ', 'red'), part('الْ', 'blue'), part('بَيْتِ', 'black')],
      [part('and ', 'red'), part('the ', 'blue'), part('house', 'black')],
    );

    expect(parts.map(({ arabic, english }) => [arabic, english])).toEqual([
      ['وَ', 'and'],
      ['الْ', 'the'],
      ['بَيْتِ', 'house'],
    ]);
  });

  test('a word in one colour has no parts to name', () => {
    expect(getWordParts([part('بَيْت', 'black')], [part('house', 'black')])).toEqual([]);
  });

  test('says nothing rather than half of it when a part has no English', () => {
    expect(
      getWordParts(
        [part('الْ', 'blue'), part('مُسْلِم', 'black'), part('ُونَ', 'green')],
        [part('the ', 'blue'), part('Muslims', 'black')],
      ),
    ).toEqual([]);
  });

  test('joins neighbours in one colour and names a repeated word once', () => {
    const parts = getWordParts(
      [part('الْ', 'blue'), part('بَ', 'black'), part('يْت', 'black')],
      [
        part('the ', 'blue'),
        part('door of ', 'black'),
        part('the ', 'blue'),
        part('house', 'black'),
      ],
    );

    expect(parts.map(({ arabic, english }) => [arabic, english])).toEqual([
      ['الْ', 'the'],
      ['بَيْت', 'door of … house'],
    ]);
  });
});
