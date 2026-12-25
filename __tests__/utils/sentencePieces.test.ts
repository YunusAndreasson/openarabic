import { sentencePieces } from '@/utils/sentencePieces';

const rows = (...forms: string[]) => forms.map((word_form, id) => ({ id, word_form }));

/** Each piece as it is drawn, with the id of the word a tap opens. */
const drawn = (words: ReturnType<typeof rows>, arabic: string) =>
  sentencePieces(words, arabic).map(
    ({ word, before, text, after }) => [before + text + after, word?.id] as const,
  );

describe('sentencePieces', () => {
  test('gives each word the punctuation it stands by, and keeps the word itself bare', () => {
    const words = rows('قَالَ', 'فَمَا', 'جَاءَ', 'بِكَ');

    expect(drawn(words, 'قَالَ: فَمَا جَاءَ بِكَ؟')).toEqual([
      ['قَالَ:', 0],
      ['فَمَا', 1],
      ['جَاءَ', 2],
      ['بِكَ؟', 3],
    ]);
    expect(sentencePieces(words, 'قَالَ: فَمَا جَاءَ بِكَ؟')[3]).toEqual({
      position: 3,
      word: words[3],
      text: 'بِكَ',
      before: '',
      after: '؟',
    });
  });

  test('puts the brackets round a verse on its first and last word', () => {
    const words = rows('قَالَ', 'اهْدِنَا', 'الصِّرَاطَ', 'الْمُسْتَقِيمَ', 'إِلَى', 'آخِرِهِ');

    expect(drawn(words, 'قَالَ ﴿ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴾ إِلَى آخِرِهِ').map(([text]) => text)).toEqual([
      'قَالَ',
      '﴿اهْدِنَا',
      'الصِّرَاطَ',
      'الْمُسْتَقِيمَ﴾',
      'إِلَى',
      'آخِرِهِ',
    ]);
  });

  test('shows the word as it is stored, where the sentence is written without vowels', () => {
    expect(drawn(rows('كِتَابٌ', 'جَمِيلٌ'), 'كتاب جميل.')).toEqual([
      ['كِتَابٌ', 0],
      ['جَمِيلٌ.', 1],
    ]);
  });

  test('does not write a mark twice that the word already holds', () => {
    expect(drawn(rows('نَعَمْ،', 'صَدَقَ'), 'نَعَمْ، صَدَقَ')).toEqual([
      ['نَعَمْ،', 0],
      ['صَدَقَ', 1],
    ]);
  });

  test('repeats a word that is stored once and said twice', () => {
    expect(drawn(rows('اللهُ', 'أَكْبَرُ'), 'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ')).toEqual([
      ['اللهُ', 0],
      ['أَكْبَرُ،', 1],
      ['اللهُ', 0],
      ['أَكْبَرُ', 1],
    ]);
  });

  test('draws a part that has no word as text', () => {
    expect(drawn(rows('قَالَ', 'الشَّاعِرُ', 'الْكَبِيرُ'), 'قَالَ ذٰلِكَ الشَّاعِرُ الْكَبِيرُ')).toEqual([
      ['قَالَ', 0],
      ['ذٰلِكَ', undefined],
      ['الشَّاعِرُ', 1],
      ['الْكَبِيرُ', 2],
    ]);
  });

  test('pairs a word that the sentence writes as two, and two that it writes as one', () => {
    expect(drawn(rows('يَا أَيُّهَا', 'النَّاسُ'), 'يَا أَيُّهَا النَّاسُ!')).toEqual([
      ['يَا أَيُّهَا', 0],
      ['النَّاسُ!', 1],
    ]);
    expect(drawn(rows('وَ', 'قَالَ', 'رَجُلٌ'), 'وَقَالَ رَجُلٌ')).toEqual([
      ['وَ', 0],
      ['قَالَ', 1],
      ['رَجُلٌ', 2],
    ]);
  });

  test('takes no word from a row that holds a comma, a dash or nothing', () => {
    expect(drawn(rows('قَالَ', '،', '', '—', 'نَعَمْ'), 'قَالَ، نَعَمْ')).toEqual([
      ['قَالَ،', 0],
      ['نَعَمْ', 4],
    ]);
  });

  test("shows the stored sentence alone when the words are another sentence's", () => {
    expect(drawn(rows('ثُمَّ', 'خَرَجَ', 'مِنَ', 'الْبَيْتِ'), 'كُنْتَ تَدْخُلُ عَلَيَّ.')).toEqual([
      ['كُنْتَ', undefined],
      ['تَدْخُلُ', undefined],
      ['عَلَيَّ.', undefined],
    ]);
  });

  test('reads a sentence that has no words, and words that have no sentence', () => {
    expect(drawn([], 'قَالَ نَعَمْ.')).toEqual([
      ['قَالَ', undefined],
      ['نَعَمْ.', undefined],
    ]);
    expect(drawn(rows('قَالَ', 'نَعَمْ'), '')).toEqual([
      ['قَالَ', 0],
      ['نَعَمْ', 1],
    ]);
    expect(sentencePieces([], '')).toEqual([]);
  });
});
