/** The Arabic faces a reader can choose, and how each is introduced. */

import { ARABIC_FONT_NAMES, type ArabicFontName } from '@/constants/fonts';

export interface ArabicFontOption {
  name: ArabicFontName;
  displayName: string;
  description: string;
  previewText: string;
}

/**
 * The picker's cards, keyed by the face each one selects.
 *
 * Two things this shape buys that the previous flat array did not:
 *
 * 1. A font's three strings live on ONE row. The display name and the one-word
 *    description used to sit in two separate keyed objects in `types/enums.ts`
 *    (`ArabicFont` and `FontDescription`), so each face was spread across three
 *    objects and stayed aligned only by all three agreeing on a SCREAMING_CASE
 *    key that appears nowhere in the data.
 * 2. `satisfies Record<ArabicFontName, …>` makes the picker TOTAL over the
 *    faces the app ships. Add a face to `ARABIC_FONT_NAMES` without a card and
 *    the build fails, instead of shipping a font no one can choose; name a card
 *    after a face that was dropped and it fails too, instead of offering a card
 *    that selects nothing. Both are the failure `resolveArabicFont` exists to
 *    clean up after.
 */
const ARABIC_FONT_CARDS = {
  'NotoSansArabic-Regular': {
    displayName: 'Noto Sans',
    description: 'Simple',
    previewText: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
  },
  DigitalKhattNewMadinaRegular: {
    displayName: 'Madina',
    description: 'Modern & clean',
    previewText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
  },
  'Amiri-Regular': {
    displayName: 'Amiri',
    description: 'Traditional',
    previewText: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
  },
  'ScheherazadeNew-Regular': {
    displayName: 'Scheherazade',
    description: 'Flowing',
    previewText: 'وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ',
  },
  'NotoNastaliqUrdu-Regular': {
    displayName: 'Nastaliq',
    description: 'Calligraphic',
    previewText: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
  },
} as const satisfies Record<ArabicFontName, Omit<ArabicFontOption, 'name'>>;

/**
 * Card order follows `ARABIC_FONT_NAMES` — the app's own list, so the default
 * face leads — rather than this module's object-literal order.
 */
export const ARABIC_FONT_OPTIONS: readonly ArabicFontOption[] = ARABIC_FONT_NAMES.map(name => ({
  name,
  ...ARABIC_FONT_CARDS[name],
}));

export const ARABIC_FONT_DISPLAY_NAMES = Object.fromEntries(
  ARABIC_FONT_OPTIONS.map(({ name, displayName }) => [name, displayName]),
) as Record<ArabicFontName, string>;
