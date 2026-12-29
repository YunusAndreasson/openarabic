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
import {
  converter,
  differenceCiede2000,
  filterDeficiencyDeuter,
  type P3,
  parse,
  type Rgb,
  wcagContrast,
} from 'culori';

import { Colors, ContrastColors, type SolidColorName } from '@/constants/colors';
import type { GrammarRole } from '@/types/ui/theme.types';
import {
  isInkTint,
  mixColors,
  pressedFill,
  pressedSurface,
  tonalSurface,
} from '@/utils/colorUtils';
import { srgbTwin } from '@/utils/wideColor';

import app from '../../app.json';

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
 * A reader tells one role from the next, and any of them from the plain word
 * around it, by colour alone, so the distances are held here as the contrasts are
 * above. Parts that meet in one word are held further apart than the rest: they are
 * the ones being compared. Counted in the published texts, these are the pairs.
 */
const MEET_IN_A_WORD: readonly (readonly [GrammarRole, GrammarRole])[] = [
  ['article', 'conjunction'],
  ['article', 'preposition'],
  ['article', 'number'],
  ['article', 'subject'],
  ['conjunction', 'negation'],
  ['conjunction', 'number'],
  ['conjunction', 'particle'],
  ['conjunction', 'preposition'],
  ['conjunction', 'pronoun'],
  ['conjunction', 'subject'],
  ['negation', 'particle'],
  ['number', 'preposition'],
  ['number', 'pronoun'],
  ['particle', 'preposition'],
  ['particle', 'pronoun'],
  ['particle', 'subject'],
  ['preposition', 'pronoun'],
  ['pronoun', 'subject'],
];

describe.each(THEMES)('%s grammar palette', (_theme, { grammar, arabicText }) => {
  const distance = differenceCiede2000();
  const roles = Object.keys(grammar) as GrammarRole[];
  const close = (pairs: readonly (readonly [GrammarRole, GrammarRole])[], least: number) =>
    pairs.filter(([one, other]) => distance(grammar[one], grammar[other]) < least);

  test('no two roles are close enough to confuse', () => {
    expect(
      close(
        roles.flatMap((one, i) => roles.slice(i + 1).map(other => [one, other] as const)),
        14,
      ),
    ).toEqual([]);
    expect(close(MEET_IN_A_WORD, 20)).toEqual([]);
  });

  // One reader in twelve men sees reds and greens as one hue. Lightness is what is left.
  test('parts of one word stay apart in red-green colour blindness', () => {
    const deuteranopia = filterDeficiencyDeuter(1);
    const seen = (role: GrammarRole) => deuteranopia(parse(grammar[role])!);
    expect(MEET_IN_A_WORD.filter(([a, b]) => distance(seen(a), seen(b)) < 8)).toEqual([]);
  });

  test('no role reads as uncoloured Arabic', () => {
    expect(roles.filter(role => distance(grammar[role], arabicText) < 20)).toEqual([]);
  });
});

/**
 * Dark is ink on near-black. Hue is spent on what a word does and on a verdict;
 * everything else is told apart by lightness, so a tinted grey here is a mistake.
 */
describe('dark is monochrome', () => {
  const toOklch = converter('oklch');
  const SPENDS_HUE = ['grammar', 'error', 'success', 'warning'];

  test('nothing but grammar and verdicts has a hue', () => {
    const tinted = Object.entries(Colors.dark)
      .filter(([name]) => !SPENDS_HUE.includes(name))
      .filter(([, value]) => typeof value === 'string' && value.startsWith('#'))
      .filter(([, value]) => (toOklch((value as string).slice(0, 7))?.c ?? 1) > 0.01);
    expect(tinted).toEqual([]);
  });

  test('the tint is the ink, and only here', () => {
    expect(isInkTint(Colors.dark)).toBe(true);
    expect(isInkTint(Colors.light)).toBe(false);
    expect(isInkTint(Colors.sepia)).toBe(false);
  });
});

describe.each(THEMES)('%s control states', (_theme, colors) => {
  // Mixing the ink into a fill that IS the ink changed nothing.
  test('a press shows on the primary fill and keeps its label readable', () => {
    const pressed = pressedFill(colors.tint, colors.text);
    expect(wcagContrast(pressed, colors.tint)).toBeGreaterThan(1.1);
    expect(wcagContrast(colors.onTint, pressed)).toBeGreaterThanOrEqual(4.5);
  });

  test('a press deepens a tonal fill', () => {
    const rest = tonalSurface(colors.elevation2, colors.tint).backgroundColor;
    const pressed = tonalSurface(colors.elevation2, colors.tint, true).backgroundColor;
    expect(wcagContrast(rest, colors.elevation2)).toBeGreaterThan(1.1);
    expect(wcagContrast(pressed, rest)).toBeGreaterThan(1.1);
  });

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

/** iOS reads each token's numbers as Display P3 (`plugins/with-display-p3.js`). */
const asDrawnOnIos = (hex: string): P3 => {
  const { r, g, b } = parse(hex) as Rgb;
  return { mode: 'p3', r, g, b };
};

describe.each(THEMES)('%s theme in Display P3', (name, colors) => {
  const ratio = (ink: string, ground: string) =>
    wcagContrast(asDrawnOnIos(ink), asDrawnOnIos(ground));

  test('every ink and every label still clears AA', () => {
    const inks = { ...colors.grammar, ...Object.fromEntries(HUE_INKS.map(k => [k, colors[k]])) };
    const faint = Object.entries(inks).flatMap(([ink, value]) =>
      HUE_SURFACES.filter(ground => ratio(value, colors[ground]) < AA_BODY_TEXT).map(
        ground => `${ink} on ${ground}`,
      ),
    );
    const text = TEXT_INKS.flatMap(ink =>
      TEXT_SURFACES.filter(ground => ratio(colors[ink], colors[ground]) < AA_BODY_TEXT).map(
        ground => `${ink} on ${ground}`,
      ),
    );
    const labels = ON_FILL_PAIRS.filter(
      ([label, fill]) => ratio(colors[label], colors[fill]) < AA_BODY_TEXT,
    );
    expect([...faint, ...text, ...labels]).toEqual([]);
  });

  test('the grammar colours are no closer together', () => {
    const distance = differenceCiede2000();
    const inks = Object.values(colors.grammar).map(asDrawnOnIos);
    const least = Math.min(
      ...inks.flatMap((one, i) => inks.slice(i + 1).map(other => distance(one, other))),
    );
    expect(least).toBeGreaterThanOrEqual(14);
  });

  // Exact inside sRGB. The golden, the green and the teal reach past its edge, where Skia
  // draws the nearest colour it has: under 5 ΔE2000, against 14 between two roles.
  test('Skia is handed the colour that Text draws, or the nearest it has', () => {
    const distance = differenceCiede2000();
    for (const [role, ink] of Object.entries(colors.grammar)) {
      expect({ role, same: distance(srgbTwin(ink), asDrawnOnIos(ink)) < 5 }).toEqual({
        role,
        same: true,
      });
    }
  });

  test('more contrast is AAA for reading and never quieter than the everyday palette', () => {
    const stepped = ContrastColors[name as keyof typeof ContrastColors];
    const quiet = [...TEXT_INKS, ...HUE_INKS, 'border', 'icon', 'chevron'] as const;
    const short = quiet.flatMap(ink =>
      HUE_SURFACES.flatMap(ground => {
        const least = ink === 'border' ? 2.5 : 7;
        const now = Math.min(
          wcagContrast(stepped[ink], stepped[ground]),
          ratio(stepped[ink], stepped[ground]),
        );
        const before = wcagContrast(colors[ink], colors[ground]);
        return now < least || now < before * 0.98 ? [`${ink} on ${ground}: ${now.toFixed(2)}`] : [];
      }),
    );
    const labels = ON_FILL_PAIRS.filter(
      ([label, fill]) => ratio(stepped[label], stepped[fill]) < AA_BODY_TEXT,
    );
    expect([...short, ...labels]).toEqual([]);
  });
});

test('the app launches on the page of its default theme, which is dark', () => {
  const splash = app.expo.plugins.find(plugin => plugin[0] === 'expo-splash-screen')?.[1];
  expect(splash).toMatchObject({ backgroundColor: Colors.dark.background.toUpperCase() });
});
