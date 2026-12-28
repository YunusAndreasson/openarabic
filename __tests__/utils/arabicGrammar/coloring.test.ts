import { describe, expect, test } from '@jest/globals';

import { Colors } from '@/constants/colors';
import { analyzeWord } from '@/utils/arabicGrammar/analyzeWord';
import { computeColoredSegments, getWordParts } from '@/utils/arabicGrammar/coloring';

const named = (arabic: string, english: string) =>
  getWordParts(analyzeWord(arabic, english)).map(part => [part.arabic, part.english, part.role]);

describe('computeColoredSegments', () => {
  test.each(Object.entries(Colors))('paints each role in the %s theme', (_, colors) => {
    expect(computeColoredSegments('وَالْبَيْتِ', 'and the house', colors)).toEqual([
      { text: 'وَ', color: colors.grammar.conjunction },
      { text: 'الْ', color: colors.grammar.article },
      { text: 'بَيْتِ', color: colors.text },
    ]);
  });

  test('gives both ends of a verb one colour', () => {
    const { grammar, text } = Colors.light;
    expect(computeColoredSegments('يَكْتُبُونَ', 'they write', Colors.light)).toEqual([
      { text: 'يَ', color: grammar.subject },
      { text: 'كْتُبُ', color: text },
      { text: 'ونَ', color: grammar.subject },
    ]);
  });

  test('leaves a plain word whole', () => {
    expect(computeColoredSegments('بَيْتٌ', 'a house', Colors.light)).toEqual([
      { text: 'بَيْتٌ', color: Colors.light.text },
    ]);
  });
});

describe('getWordParts', () => {
  test('names every part, in the order it is read', () => {
    expect(named('وَالْبَيْتِ', 'and the house')).toEqual([
      ['وَ', 'and', 'conjunction'],
      ['الْـ', 'the', 'article'],
      ['بَيْتِ', 'house', undefined],
    ]);
  });

  test('draws a part with the joins it has in the word', () => {
    expect(named('بِكِتَابِهِ', 'with his book')).toEqual([
      ['بِـ', 'with', 'preposition'],
      ['كِتَابِ', 'book', undefined],
      ['ـهِ', 'his', 'pronoun'],
    ]);
    // A bracket is no letter to join to.
    expect(named('﴿وَمَا', 'and what')[0]).toEqual(['وَ', 'and', 'conjunction']);
    // د joins to nothing after it.
    expect(named('وَلَدُهُ', 'his child')).toEqual([
      ['وَلَدُ', 'child', undefined],
      ['هُ', 'his', 'pronoun'],
    ]);
    expect(named('يَكْتُبُونَ', 'they write')).toEqual([
      ['يَـ…ـونَ', 'they', 'subject'],
      ['كْتُبُ', 'write', undefined],
    ]);
  });

  test('names an article English leaves out, without its brackets', () => {
    expect(named('الْحَقِّ', 'of truth')).toEqual([
      ['الْـ', 'the', 'article'],
      ['حَقِّ', 'of truth', undefined],
    ]);
  });

  test('shows a plural as an ending', () => {
    expect(named('الْمُؤْمِنُونَ', 'the believers')).toEqual([
      ['الْـ', 'the', 'article'],
      ['مُؤْمِنُ', 'believer', undefined],
      ['ـونَ', '-s', 'number'],
    ]);
  });

  test.each([
    ['وَاجِبَاتٌ', 'some duties', 'some duty', '-s'],
    ['ظُلُمَاتٌ', 'some darknesses', 'some darkness', '-es'],
  ])('leaves a whole English word when the plural is off %s', (arabic, english, stem, ending) => {
    expect(named(arabic, english).map(part => part[1])).toEqual([stem, ending]);
  });

  test('names a word made only of small parts', () => {
    expect(named('إِنَّهُ', 'indeed it is')).toEqual([
      ['إِنَّـ', 'indeed', 'particle'],
      ['ـهُ', 'it', 'pronoun'],
    ]);
  });

  test.each([
    ['بَيْتٌ', 'a house'],
    // "adhered" would be left with no Arabic to stand for it.
    ['مِنْهُ', 'adhered from it'],
    // "she wrote it", with the "wrote" missing from the gloss.
    ['كَتَبَتْهُ', 'she it'],
  ])('says nothing about %s = %s', (arabic, english) => {
    expect(named(arabic, english)).toEqual([]);
  });
});
