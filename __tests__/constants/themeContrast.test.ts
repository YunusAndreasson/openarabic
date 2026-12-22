/**
 * Theme contrast invariants, measured on the real palette.
 *
 * - Every text ink clears WCAG AA (4.5:1) on every surface text sits on, in all
 *   three themes. Three light and three sepia inks used to sit between 3.2:1
 *   and 4.4:1 on the page, and ThemedText dimmed captions further with opacity.
 * - That includes the colours that are ALSO text: the tint (button labels,
 *   links), the status colours (the review grades, the password meter, a
 *   word's difficulty) and the grammar palette (the gloss in the word sheet).
 *   Sepia's amber was 2.46:1 as the "Barely" label while the neutral inks
 *   around it were held to 4.5.
 * - A label on a filled control clears AA against that fill.
 * - A glyph or bar that carries information clears 3:1 (WCAG 1.4.11).
 * - The elevation ladder rises in every theme. Sepia's elevation1 used to be
 *   darker than its page, so raised surfaces sank.
 * - A border is visible against the fill it outlines. Sepia's `border` used to
 *   BE its elevation1, so an input's resting edge was its own fill colour.
 */

import { describe, expect, test } from '@jest/globals';
import { differenceCiede2000, wcagContrast } from 'culori';

import { Colors, type SolidColorName } from '@/constants/colors';
import { mixColors, pressedSurface } from '@/utils/colorUtils';

const THEMES = Object.entries(Colors);

const TEXT_INKS = [
  'text',
  'arabicText',
  'subtitleText',
  'secondaryText',
  'englishText',
  'textTertiary',
  'subtleLabelText',
] as const satisfies readonly SolidColorName[];

const TEXT_SURFACES = [
  'background',
  'elevation0',
  'elevation1',
  'elevation2',
  'elevation3',
  'card',
] as const satisfies readonly SolidColorName[];

/**
 * Hues that also set text. Held to the surfaces they are set on: the page, the
 * tab bar and inputs (elevation1), sheets and toasts (elevation2) and cards.
 * `elevation3` is the word tooltip, which only ever holds neutral ink — and in
 * the dark theme a red light enough for it would stop reading as red.
 */
const HUE_INKS = [
  'tint',
  'live',
  'error',
  'success',
  'warning',
  'accent',
  'violet',
  'tabLabelSelected',
] as const satisfies readonly SolidColorName[];

const HUE_SURFACES = [
  'background',
  'elevation1',
  'elevation2',
  'card',
] as const satisfies readonly SolidColorName[];

/** A label or glyph on a filled control, and the fill it sits on. */
const ON_FILL_PAIRS = [
  ['onTint', 'tint'],
  ['onTint', 'live'],
  ['onError', 'error'],
  ['onWarning', 'warning'],
  ['white', 'badge'],
] as const satisfies readonly (readonly [SolidColorName, SolidColorName])[];

/** Graphics that carry information, and a surface each is drawn on. */
const GRAPHIC_PAIRS = [
  ['icon', 'background'],
  ['icon', 'card'],
  ['tabIconDefault', 'elevation1'],
  ['tabIconSelected', 'elevation1'],
  ['progressIndicator', 'card'],
  ['readingProgressIndicator', 'card'],
  ['chartAccent', 'card'],
  ['chevron', 'background'],
  ['chevron', 'card'],
  ['chevron', 'elevation2'],
  ['badge', 'elevation1'],
] as const satisfies readonly (readonly [SolidColorName, SolidColorName])[];

const AA_BODY_TEXT = 4.5;
const AA_GRAPHIC = 3;

describe('theme contrast', () => {
  describe.each(THEMES)('%s theme', (_name, colors) => {
    test.each(TEXT_INKS)('%s clears AA on every text surface', ink => {
      for (const surface of TEXT_SURFACES) {
        expect({
          surface,
          clears: wcagContrast(colors[ink], colors[surface]) >= AA_BODY_TEXT,
        }).toEqual({ surface, clears: true });
      }
    });

    test.each(HUE_INKS)('%s clears AA as text on the surfaces it is set on', ink => {
      for (const surface of HUE_SURFACES) {
        expect({
          surface,
          clears: wcagContrast(colors[ink], colors[surface]) >= AA_BODY_TEXT,
        }).toEqual({ surface, clears: true });
      }
    });

    test('every grammar colour clears AA as text', () => {
      for (const [role, ink] of Object.entries(colors.grammar)) {
        for (const surface of HUE_SURFACES) {
          expect({
            role,
            surface,
            clears: wcagContrast(ink, colors[surface]) >= AA_BODY_TEXT,
          }).toEqual({ role, surface, clears: true });
        }
      }
    });

    test.each(ON_FILL_PAIRS)('%s clears AA on a %s fill', (ink, fill) => {
      expect(wcagContrast(colors[ink], colors[fill])).toBeGreaterThanOrEqual(AA_BODY_TEXT);
    });

    test.each(GRAPHIC_PAIRS)('%s clears 3:1 on %s', (ink, surface) => {
      expect(wcagContrast(colors[ink], colors[surface])).toBeGreaterThanOrEqual(AA_GRAPHIC);
    });

    test('each elevation step is at least as light as the one below it (dark: as dark)', () => {
      // Light and sepia raise a surface by lightening it; dark raises it by
      // lifting it off near-black, which is also lightening. Either way the
      // ladder must not run backwards.
      const ladder = [colors.elevation0, colors.elevation1, colors.elevation2, colors.elevation3];
      for (let level = 1; level < ladder.length; level += 1) {
        const below = ladder[level - 1] ?? '';
        const above = ladder[level] ?? '';
        expect(lightness(above)).toBeGreaterThanOrEqual(lightness(below));
      }
      expect(lightness(colors.elevation1)).toBeGreaterThan(lightness(colors.elevation0));
    });

    test('a border stands off every surface it is drawn on', () => {
      // 1.1 rather than a token nudge: the light theme's border used to be
      // 1.06:1 on the page, which a hairline cannot carry.
      for (const surface of TEXT_SURFACES) {
        expect({ surface, visible: wcagContrast(colors.border, colors[surface]) > 1.1 }).toEqual({
          surface,
          visible: true,
        });
      }
    });

    test('the receding text inks never climb back up the ladder', () => {
      // Most prominent first. Equal is allowed — the light themes are pinned to
      // the AA floor at the bottom — but a quieter role must not out-contrast a
      // louder one, on the page where they sit side by side.
      const ladder = [
        'text',
        'subtitleText',
        'secondaryText',
        'textTertiary',
        'subtleLabelText',
      ] as const satisfies readonly SolidColorName[];
      for (let step = 1; step < ladder.length; step += 1) {
        const louder = ladder[step - 1] ?? 'text';
        const quieter = ladder[step] ?? 'text';
        // 0.2 of tolerance: two inks pinned to the same floor differ by rounding.
        expect(wcagContrast(colors[quieter], colors.background)).toBeLessThanOrEqual(
          wcagContrast(colors[louder], colors.background) + 0.2,
        );
      }
    });
  });
});

/**
 * The dark tint is a periwinkle in the middle of the blues the grammar palette
 * also uses. A reader tells `and` from a link, and one role from the next, by
 * hue alone, so the distances are held here as the contrasts are above.
 */
describe('dark grammar palette', () => {
  const { grammar, tint, accent, violet } = Colors.dark;
  const distance = differenceCiede2000();
  const roles = Object.entries(grammar);

  test('no two roles are close enough to confuse', () => {
    for (const [index, [role, ink]] of roles.entries()) {
      for (const [other, otherInk] of roles.slice(index + 1)) {
        expect({ role, other, distinct: distance(ink, otherInk) >= 11 }).toEqual({
          role,
          other,
          distinct: true,
        });
      }
    }
  });

  test('no role reads as the tint, or as a fallback ink', () => {
    for (const [role, ink] of roles) {
      for (const [name, flat] of Object.entries({ tint, accent, violet })) {
        expect({ role, name, distinct: distance(ink, flat) >= 11 }).toEqual({
          role,
          name,
          distinct: true,
        });
      }
    }
  });
});

describe.each(THEMES)('%s control states', (_theme, colors) => {
  // The press used to be the next elevation up, which on the light theme is the
  // same white as the card: a pressed row showed nothing.
  test.each(['background', 'card', 'elevation1', 'elevation2'] as const)(
    'a press shows on %s and keeps body text readable',
    surface => {
      const pressed = pressedSurface(colors[surface], colors.text);
      expect(wcagContrast(pressed, colors[surface])).toBeGreaterThan(1.1);
      expect(wcagContrast(colors.text, pressed)).toBeGreaterThanOrEqual(4.5);
      expect(wcagContrast(colors.secondaryText, pressed)).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(['background', 'card', 'elevation1'] as const)(
    'an unavailable label can still be made out on %s',
    surface => {
      const fill = mixColors(colors[surface], colors.text, 0.08);
      expect(wcagContrast(colors.disabled, fill)).toBeGreaterThanOrEqual(3);
    },
  );
});

/** Relative luminance ordering is enough here; contrast against white gives it. */
function lightness(hex: string): number {
  return 1 / wcagContrast(hex, '#ffffff');
}
