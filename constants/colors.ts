/**
 * OpenArabic Color System - OKLCH Based
 *
 * Uses OKLCH color space while preserving exact visual appearance of the
 * original hex-based colors. All colors have been converted from hex values
 * to maintain visual consistency.
 *
 * OKLCH Benefits:
 * - Perceptually uniform: Equal lightness changes = equal visual brightness changes
 * - Predictable contrast: Easier to calculate WCAG compliance
 * - Future-proof: Can adjust entire palettes by tweaking L/C/H values
 * - Better gradients: Smoother color transitions
 */

import type { ThemeColors } from '@/types/ui/theme.types';
import { convertFlatPalette, convertNestedPalette, withAlpha } from '@/utils/colorUtils';

// =============================================================================
// OKLCH PALETTE DEFINITIONS (Reverse-engineered from existing hex colors)
// =============================================================================

/**
 * Forest Green Family - Core sage-green tones
 * Hue range: 157-168° (blue-green)
 */
const forestOKLCH = {
  darkest: { l: 0.2711, c: 0.0272, h: 163.6 }, // #1A2B23
  dark: { l: 0.3389, c: 0.0253, h: 167.6 }, // #2B3C35
  medium: { l: 0.4539, c: 0.0255, h: 162.1 }, // #4A5B52
  light: { l: 0.5756, c: 0.0315, h: 158.1 }, // #6A7F72
  lighter: { l: 0.7478, c: 0.0382, h: 157.7 }, // #9AB5A4
} as const;

/**
 * Sage Backgrounds - the light theme's green-tinted surfaces
 * Hue range: 160-165° (subtle green tint)
 */
const sageOKLCH = {
  // The light theme's border. It used to be `light` below (L 0.95), which is
  // 1.06:1 on the page: a hairline drawn in it under a dictionary row or a
  // settings group was there in the code and absent on the screen. 0.93 gives
  // 1.13 on the page, 1.17 on elevation1 and 1.21 on a card — the same ratios
  // sepia's `paper.outline` takes, so a rule reads alike in both light themes.
  outlineLight: { l: 0.93, c: 0.014, h: 162.0 },
  light: { l: 0.95, c: 0.0116, h: 162.0 }, // #E8F1EC (unchanged)
  lighter: { l: 0.9715, c: 0.0066, h: 160.1 }, // #F2F7F4 (unchanged)
  lightest: { l: 0.9833, c: 0.0025, h: 165.1 }, // #F8FAF9 (unchanged)
} as const;

/**
 * Night - the dark theme's surfaces and neutral inks
 *
 * Near-black and white, with a trace of warmth (hue 60-85°, chroma 0.002 in the
 * surfaces and 0.004 in the inks) so the greys sit with paper and lamplight
 * instead of drifting blue on an OLED screen. In this theme colour belongs to
 * three things only: a cover, a grammar role on an Arabic word, and a verdict
 * (wrong, unsure, right). Everything else is ranked by lightness, weight and
 * shape.
 *
 * Surfaces separate by lightness alone, each at least 1.1:1 on the one below it:
 * no shadow and no stroke, see `constants/elevation.ts`.
 */
const nightOKLCH = {
  void: { l: 0.12, c: 0.002, h: 60 }, // Ink on lit fills (tint, error), and shadow
  page: { l: 0.142, c: 0.002, h: 60 }, // elevation0
  card: { l: 0.202, c: 0.002, h: 60 }, // elevation1 — sheets and the tab bar too
  raised: { l: 0.244, c: 0.002, h: 60 }, // elevation2 — the mini player, dialogs, options
  tooltip: { l: 0.286, c: 0.002, h: 60 }, // elevation3 — toasts, a row being dragged
  outline: { l: 0.35, c: 0.002, h: 60 }, // Borders — 1.26:1 even on the tooltip
  badge: { l: 0.505, c: 0.003, h: 70 }, // Under white — see `badge` in the dark theme
  dim: { l: 0.56, c: 0.003, h: 70 }, // Sheet handles, chart threshold lines
  disabled: { l: 0.58, c: 0.003, h: 70 }, // at least 3:1 on the disabled wash, on any surface
  icon: { l: 0.7, c: 0.003, h: 75 }, // Resting glyphs and tab icons
  data: { l: 0.88, c: 0.004, h: 85 }, // Charts and progress — a step under the number they explain
  white: { l: 0.955, c: 0.004, h: 85 }, // Text, Arabic, and the one filled action
} as const;

/**
 * Tint Colors - what can be tapped, or is selected
 *
 * Sage in the light theme. The dark theme has no tint of its own: an action is
 * the brightest thing on the page, so there the role is `night.white`, the body
 * ink. Colour can then no longer say "tap here" or "this one", and shape does:
 * a fill, an underline, a solid glyph, a lit plate. `isInkTint` in
 * `utils/colorUtils.ts` is how a component asks which of the two it has.
 */
const tintOKLCH = {
  // Lightness is pinned by contrast, not by taste. At the previous 0.5624 this
  // resolved to #568066, which put a filled button's white label at 4.46:1 and
  // an outlined/ghost label on the page at 4.15:1 — both under the 4.5:1 WCAG
  // AA floor for normal text. 0.54 lands them at 4.86 and 4.51. Anything
  // lighter fails again, so raise this only with the numbers rechecked.
  primary: { l: 0.54, c: 0.0622, h: 156.2 }, // Vibrant sage for light mode
} as const;

/**
 * Chevron - the disclosure glyph. A graphic, so it is held to 3:1 rather than
 * to a text ink's 4.5, and sits below all of them.
 */
const chevronOKLCH = {
  light: { l: 0.61, c: 0.025, h: 160 },
  dark: { l: 0.56, c: 0.003, h: 70 },
  sepia: { l: 0.61, c: 0.05, h: 55 },
} as const;

/**
 * Disabled State - Light and sepia (the dark theme's is `night.disabled`)
 * Desaturated mid-tone for inactive elements
 * Follows Material Design 3 and iOS HIG best practices
 */
const disabledOKLCH = {
  universal: { l: 0.55, c: 0.014, h: 160 }, // Desaturated grey-green
} as const;

/**
 * Semantic Colors - Status indicators
 *
 * A status colour is a TEXT ink, not only a fill: the review grade buttons set
 * their label and interval in it ("Barely · 10 min"), the password meter its
 * strength word, the word screen its difficulty. So the light values are pinned
 * the way `tint` and the grammar palette are — the lightest that clears 4.5:1
 * on the page. `success` sat at 4.23:1 and `warning` at 3.02:1 (3.25 on the
 * card the grade buttons use), which made amber the one grade a learner had to
 * squint at. Amber cannot stay amber that dark, so its hue moves 84° → 70° to
 * land on a bronze rather than an olive, and to sit midway between the grammar
 * palette's golden (50°) and amber (90°) instead of on top of one: at this
 * lightness a hue is the only thing left to tell two of them apart.
 */
const semanticOKLCH = {
  error: { l: 0.568, c: 0.2002, h: 26.4 }, // #D32F2F — 4.60:1 on the page
  // The dark three are the theme's only status colours, on a page without any
  // other hue. They need less chroma to be seen there than they did on indigo.
  errorDark: { l: 0.7, c: 0.155, h: 25 }, // Brick — 6.3:1 on a sheet
  success: { l: 0.53, c: 0.12, h: 151.8 }, // 4.60:1 on the page (was 0.5498, 4.23:1)
  successDark: { l: 0.76, c: 0.105, h: 155 }, // Leaf
  warning: { l: 0.55, c: 0.125, h: 70 }, // 4.59:1 on the page (was L 0.65 / 84°, 3.02:1)
  warningDark: { l: 0.83, c: 0.1, h: 88 }, // Straw
} as const;

/**
 * Chart Accent - Vivid azure data-ink for charts in the light themes
 * Data lines and points have to pop against card surfaces without reading as a
 * control. Validated ≥3:1 contrast + OKLCH chroma floor against each card. The
 * dark theme draws its data in `night.data`: one ink, and a track mixed from it.
 */
const chartAccentOKLCH = {
  light: { l: 0.5, c: 0.13, h: 230 }, // Vivid azure on white card
  // Sepia gamut is tight here: C 0.13 authored clamps to ~0.103 in sRGB —
  // lower authored C values clamp below the 0.1 chroma floor and fail validation.
  sepia: { l: 0.55, c: 0.13, h: 215 }, // Teal-azure on warm paper
} as const;

/**
 * Violet - Purple tones for infixes (verb form transformations)
 * Hue range: 300-320° (purple-violet)
 * Represents transformation - the role of infixes in verb forms VII, VIII, X
 */
const violetOKLCH = {
  light: { l: 0.55, c: 0.12, h: 300 }, // Medium purple for light mode
  // Orchid: the grammar palette's future tense holds 298° in this theme.
  dark: { l: 0.655, c: 0.106, h: 322 },
  sepia: { l: 0.5, c: 0.1, h: 320 }, // Muted purple-pink for sepia
} as const;

/**
 * Indigo - the fallback ink for diacritics
 * Hue range: 260-270° (indigo blue) in light and sepia. The dark grammar palette
 * uses the blues on both sides of it, so there the role is a rose.
 */
const indigoOKLCH = {
  light: { l: 0.52, c: 0.11, h: 265 }, // Rich indigo for light mode
  dark: { l: 0.84, c: 0.065, h: 351 },
  sepia: { l: 0.48, c: 0.09, h: 270 }, // Muted blue-purple for sepia
} as const;

/**
 * Affix - the fallback ink for a second prefix whose role colour is already used
 * in the word (بِ and لِ are both prepositions). Light and sepia give it their
 * tint. The dark tint is the ink the rest of the word is set in, so there it is a
 * dusty red no role uses: ΔE2000 17 from the nearest.
 */
const affixOKLCH = {
  dark: { l: 0.68, c: 0.11, h: 10 },
} as const;

/**
 * Coral - Warm terracotta for definite article
 * Hue range: 30-40° (coral/terracotta)
 * Earthy warm tone distinct from error red
 */
const coralOKLCH = {
  light: { l: 0.62, c: 0.1, h: 35 }, // Warm coral for light mode
  dark: { l: 0.72, c: 0.11, h: 35 }, // Light coral for dark mode
  sepia: { l: 0.58, c: 0.09, h: 40 }, // Terracotta for sepia mode
} as const;

/**
 * Pure Values - Green-tinted neutrals
 */
const pureOKLCH = {
  white: { l: 0.9965, c: 0.004, h: 157.0 }, // Sage-green brand tint
} as const;

/**
 * Sepia Pure Values
 */
const sepiaPureOKLCH = {
  white: { l: 0.9912, c: 0.0069, h: 88.6 }, // #FEFCF7
  black: { l: 0.1544, c: 0.0073, h: 34.3 }, // #0F0B0A
} as const;

/**
 * Grammar Color Family - Dedicated educational palette for grammar concept coloring
 * Hue range: 50-270° (golden → green → cyan → blue → purple-violet), 42-298° in dark
 * 12 perceptually distinct colors with 15-25° spacing for visual clarity
 * Common co-occurring pairs get 40°+ separation (definiteArticle↔preposition = 40°)
 * Lightness adjusts per theme: light (0.515-0.555), dark (0.655-0.87), sepia (0.495-0.53)
 * Chroma alternates high/low in the green band (125-200°) for perceptual distinction
 *
 * The light and sepia lightnesses are set by contrast, not taste: every colour
 * here paints body-size English in the word sheet as well as the Arabic, so each
 * must clear WCAG AA 4.5:1 on its own page background. They previously sat at
 * 0.52-0.62 / 0.5-0.6, where ten of the twelve landed between 3.2:1 and 4.5:1 —
 * legible as large Arabic, under the bar as a gloss. Hue and chroma are
 * untouched, so the palette's relationships are unchanged; the closest pair is
 * still periwinkle/violet in sepia at the same 19.1 RGB as before.
 *
 * The dark values are a set of their own: mineral pigments, a quarter less chroma
 * than the light ones' neighbours would suggest, because on a page with no other
 * colour a little goes a long way. What keeps them apart is not strength but a
 * search over all fourteen inks at once (these twelve, the fallback rose and the
 * orchid) with each role held to its own hue family, so `the` is still clay and
 * `and` still blue. Neighbouring hues alternate in lightness, which is what
 * separates them on a phone. The closest pair is ΔE2000 13.9 (it was 12.1 at the
 * higher chroma) and none is nearer than 19 to the white they sit beside.
 * `themeContrast.test.ts` holds contrast in all three themes, and those two
 * distances in this one.
 */
const grammarOKLCH = {
  golden: {
    light: { l: 0.555, c: 0.11, h: 50 },
    dark: { l: 0.761, c: 0.091, h: 42 },
    sepia: { l: 0.53, c: 0.09, h: 53 },
  },
  amber: {
    light: { l: 0.545, c: 0.12, h: 90 },
    dark: { l: 0.72, c: 0.1, h: 81 },
    sepia: { l: 0.525, c: 0.1, h: 93 },
  },
  lime: {
    light: { l: 0.54, c: 0.13, h: 110 },
    dark: { l: 0.87, c: 0.1, h: 104 },
    sepia: { l: 0.52, c: 0.11, h: 113 },
  },
  olive: {
    light: { l: 0.52, c: 0.14, h: 125 },
    dark: { l: 0.655, c: 0.091, h: 112 },
    sepia: { l: 0.5, c: 0.12, h: 128 },
  },
  yellowGreen: {
    light: { l: 0.54, c: 0.08, h: 140 },
    dark: { l: 0.87, c: 0.085, h: 139 },
    sepia: { l: 0.515, c: 0.06, h: 142 },
  },
  sage: {
    light: { l: 0.52, c: 0.14, h: 155 },
    dark: { l: 0.702, c: 0.1, h: 145 },
    sepia: { l: 0.5, c: 0.12, h: 157 },
  },
  mintGreen: {
    light: { l: 0.535, c: 0.08, h: 170 },
    dark: { l: 0.67, c: 0.1, h: 180 },
    sepia: { l: 0.515, c: 0.06, h: 172 },
  },
  seafoam: {
    light: { l: 0.515, c: 0.14, h: 185 },
    dark: { l: 0.87, c: 0.075, h: 186 },
    sepia: { l: 0.495, c: 0.12, h: 187 },
  },
  teal: {
    light: { l: 0.535, c: 0.08, h: 200 },
    dark: { l: 0.736, c: 0.1, h: 208 },
    sepia: { l: 0.52, c: 0.06, h: 202 },
  },
  skyBlue: {
    light: { l: 0.54, c: 0.1, h: 225 },
    dark: { l: 0.86, c: 0.078, h: 233 },
    sepia: { l: 0.52, c: 0.08, h: 227 },
  },
  periwinkle: {
    light: { l: 0.545, c: 0.09, h: 250 },
    dark: { l: 0.665, c: 0.082, h: 246 },
    sepia: { l: 0.525, c: 0.07, h: 252 },
  },
  violet: {
    light: { l: 0.55, c: 0.08, h: 270 },
    dark: { l: 0.755, c: 0.068, h: 298 },
    sepia: { l: 0.525, c: 0.06, h: 272 },
  },
} as const;

/**
 * Autumn Sepia Family - Warm nostalgic tones
 * Hue range: 44-68° (orange-brown)
 */
const autumnOKLCH = {
  darkest: { l: 0.2308, c: 0.0327, h: 44.7 }, // #2A1810
  dark: { l: 0.2918, c: 0.0414, h: 45.3 }, // #3D251A
  medium: { l: 0.3839, c: 0.057, h: 49.6 }, // #5C3A27
  light: { l: 0.5335, c: 0.0702, h: 60.0 }, // #8B6342
  lighter: { l: 0.6858, c: 0.0713, h: 67.6 }, // #B8926A
} as const;

/**
 * Autumn Paper - Parchment backgrounds
 * Hue range: 40-74° (warm sepia)
 *
 * `raised` and `outline` exist because the sepia ladder used to run backwards.
 * Its elevation1 was `light` (L 0.9319), DARKER than the page it sat on
 * (`lighter`, L 0.9406), so every surface the other two themes raise — inputs,
 * app-owned sheets, the word tooltip — sank into the page in sepia. And `border`
 * was that same `light`, so an input's resting edge was painted in its own fill
 * colour and did not exist. `raised` sits between the page and `lightest` at the
 * same ~1.03:1 step the light theme takes from page to elevation1; `outline` is
 * the dedicated border, darker than every surface it outlines (1.13:1 on the
 * page, 1.17:1 on `raised`), the sepia counterpart of `sage.outline`.
 */
const autumnPaperOKLCH = {
  outline: { l: 0.9, c: 0.033, h: 73 }, // Borders — below every sepia surface
  light: { l: 0.9319, c: 0.0301, h: 73.9 }, // #F5E6D3
  lighter: { l: 0.9406, c: 0.0273, h: 72.8 }, // #F7E9D8 — the page
  raised: { l: 0.951, c: 0.0222, h: 70.2 }, // elevation1 — one step above the page
  lightest: { l: 0.9602, c: 0.0171, h: 67.6 }, // #FAF0E6
} as const;

/**
 * Autumn Accent - Interactive amber
 * Hue range: 60-62° (rich amber)
 */
const autumnAccentOKLCH = {
  // Pinned by contrast, as the light theme's tint is. At 0.5627 (#A0662F) an
  // outlined or ghost button's label, a text link and the selected tab label
  // were 3.97:1 on the page and 4.10:1 on the tab bar. 0.53 is 4.58 and 4.73,
  // and a filled button's label goes from 4.62 to 5.33.
  //
  // Chroma rises with it (0.1025 → 0.115). The grammar palette's golden — the
  // definite article, the most frequent colour in a text — is 8° away, and the
  // lighter accent was told apart from it by lightness. At one lightness the
  // accent has to be the more saturated of the two to stay the accent.
  primary: { l: 0.53, c: 0.115, h: 61.5 },
} as const;

/**
 * Autumn Semantic Colors
 *
 * Text inks, pinned to 4.5:1 on the sepia page for the reason given at
 * `semanticOKLCH`. They were 3.51 (error), 3.15 (success) and 2.46 (warning),
 * and a destructive button's white label was 4.08 on its own fill.
 *
 * Pinning lightness removes the one thing that used to tell them apart from
 * each other and from the amber `tint` (61°), so the hues are spread instead:
 * brick 30°, mustard 88°, moss 135°. Mustard is kept well clear of the tint,
 * which shares screens and a role with it (a "Fair" password beside a tinted
 * link); that leaves it close to the grammar palette's amber (93°), which
 * colours Arabic and never a control. Do not move it toward 61° to fix that:
 * at 78° it was indistinguishable from the accent. Success was an olive at
 * 120°, which at this lightness is the same colour as the mustard beside it.
 */
const autumnSemanticOKLCH = {
  error: { l: 0.5375, c: 0.1438, h: 30.2 }, // 4.60:1 on the page
  success: { l: 0.5125, c: 0.105, h: 135 }, // 4.58:1
  warning: { l: 0.5225, c: 0.125, h: 88 }, // 4.61:1
} as const;

/**
 * Text Hierarchy - the neutral inks below `text`
 *
 * Five tiers and no more: `text`, then `subtitle`, `secondary`, `tertiary` and
 * `subtleLabel`. There used to be eight names here, and in every theme several
 * of them were one colour — `caption`, `tertiary`, `secondaryMetadata` and
 * `subtleLabel` were all L 0.53–0.54 in the light theme — so a call site that
 * read as picking a tier was not picking anything.
 *
 * The tiers are matched across themes by perceived contrast (APCA Lc on the
 * page), not by WCAG ratio, which overstates light-on-dark text:
 *
 *              text   subtitle   secondary   tertiary   subtleLabel
 *   light       96       88         80          70          69
 *   dark        98       84         71          60          53
 *   sepia       92       86         81          72          66
 *
 * The receding light and sepia tiers are pinned by contrast, not by taste: each
 * is at or above 4.5:1 on its theme's DARKEST text surface (the page: light
 * L 0.9715, sepia L 0.9406), so they can recede no further than this and the
 * bottom two meet in the light theme. Raise any of them only with the ratio
 * rechecked — `themeContrast.test.ts` will say so.
 */
const textHierarchyOKLCH = {
  light: {
    subtitle: { l: 0.3767, c: 0.0256, h: 164.7 }, // #35463E — 9.24:1 on the page
    tertiary: { l: 0.535, c: 0.0315, h: 158.1 }, // 4.71:1 (was forest.light, 3.96:1)
    subtleLabel: { l: 0.54, c: 0.028, h: 160.0 }, // 4.60:1 (was 0.62, 3.31:1)
  },
  dark: {
    // Four tiers below `text`, each a visible step down. `secondary` once shared
    // `subtitle`'s value, which set an English gloss almost as bright as the
    // Arabic it explains and left size alone to tell the two apart.
    //
    // With no hue left to rank by, the steps carry the hierarchy alone, so the
    // first of them is the widest: Arabic to its English. 0.72 is the floor: WCAG
    // scores it 8:1 on the page, but the eye reads light-on-dark small type as
    // fainter than that. Do not add a tier below it.
    subtitle: { l: 0.89, c: 0.004, h: 85 },
    secondary: { l: 0.82, c: 0.004, h: 80 },
    tertiary: { l: 0.765, c: 0.004, h: 80 },
    subtleLabel: { l: 0.72, c: 0.004, h: 80 },
  },
  sepia: {
    subtitle: { l: 0.3337, c: 0.0476, h: 51.1 }, // #4A2F1F
    tertiary: { l: 0.4742, c: 0.0668, h: 51.9 }, // #7A5138 — 5.75:1 on the page
    subtleLabel: { l: 0.52, c: 0.055, h: 55.0 }, // 4.68:1 (was 0.58, 3.65:1)
  },
} as const;

// =============================================================================
// CONVERT OKLCH TO HEX (using helper functions for DRY code)
// =============================================================================

const forest = convertFlatPalette(forestOKLCH);
const sage = convertFlatPalette(sageOKLCH);
const night = convertFlatPalette(nightOKLCH);
const tint = convertFlatPalette(tintOKLCH);
const chevron = convertFlatPalette(chevronOKLCH);
const disabled = convertFlatPalette(disabledOKLCH);
const semantic = convertFlatPalette(semanticOKLCH);
const chartAccent = convertFlatPalette(chartAccentOKLCH);
const violet = convertFlatPalette(violetOKLCH);
const indigo = convertFlatPalette(indigoOKLCH);
const affix = convertFlatPalette(affixOKLCH);
const coral = convertFlatPalette(coralOKLCH);
const sepiaPure = convertFlatPalette(sepiaPureOKLCH);

const pure = {
  ...convertFlatPalette(pureOKLCH),
  transparent: 'transparent',
} as const;

const grammar = convertNestedPalette(grammarOKLCH);

const autumn = {
  ...convertFlatPalette(autumnOKLCH),
  paper: convertFlatPalette(autumnPaperOKLCH),
  accent: convertFlatPalette(autumnAccentOKLCH),
  semantic: convertFlatPalette(autumnSemanticOKLCH),
} as const;

const textHierarchy = convertNestedPalette(textHierarchyOKLCH);

// =============================================================================
// BASE PALETTE - Public API
// =============================================================================

const basePalette = {
  forest,
  sage,
  night,
  tint,
  chevron,
  disabled,
  semantic,
  violet,
  indigo,
  affix,
  coral,
  pure,
  autumn,
  sepiaPure,
  grammar,
  chartAccent,
  charts: {
    ui: {
      grid: sage.light,
      // One step above the card, so the grid stays recessive
      gridDark: night.raised,
      gridSepia: autumn.paper.light,
      threshold: forest.lighter,
      thresholdDark: night.dim,
      thresholdSepia: autumn.lighter,
    },
  },
} as const;

// =============================================================================
// OPACITY & ELEVATION (Unchanged from original)
// =============================================================================

const opacity = {
  subtle: 0.04,
  medium: 0.08,
  strong: 0.1,
  active: 0.12,
  border: 0.15,
  overlay: 0.52,
  backdrop: 0.68,
  darkBackdrop: 0.7, // Dark-mode modal scrim — opaque enough to obscure content, light enough to feel modern
  header: 0.96,
  full: 0.97,
} as const;

const elevation = {
  light: {
    level0: basePalette.sage.lighter,
    level1: basePalette.sage.lightest,
    level2: basePalette.pure.white,
    level3: basePalette.pure.white,
  },
  dark: {
    level0: basePalette.night.page,
    level1: basePalette.night.card,
    level2: basePalette.night.raised,
    level3: basePalette.night.tooltip,
  },
  sepia: {
    level0: basePalette.autumn.paper.lighter,
    // Above the page, as in the other two themes. This was `paper.light`, which
    // sits BELOW `lighter` — see `autumnPaperOKLCH`.
    level1: basePalette.autumn.paper.raised,
    level2: basePalette.autumn.paper.lightest,
    level3: basePalette.sepiaPure.white,
  },
} as const;

// =============================================================================
// GRAMMAR COLORS FACTORY
// =============================================================================

/**
 * Factory function to create grammar color palette for any theme variant.
 * Single source of truth for grammar role → color mapping.
 *
 * Frequency-based assignment with maximum hue separation for co-occurring roles:
 *   - definiteArticle: golden (50°) - 40° from preposition (co-occur in بِالْحَقِّ)
 *   - preposition: amber (90°) - Highest frequency (27x)
 *   - particle: lime (110°) - 20° from prep
 *   - negation: olive (125°) - High C, low L for contrast with neighbors
 *   - plural: yellowGreen (140°) - Low C, high L (alternating pattern)
 *   - possessive: sage (155°) - High C, low L; 2nd highest frequency (24x)
 *   - verbConjugation: mintGreen (170°) - Low C, high L (alternating pattern)
 *   - interrogative: seafoam (185°) - High C, low L
 *   - demonstrative: teal (200°) - Low C, high L
 *   - subjectPrefix: skyBlue (225°) - 25° gap
 *   - conjunction: periwinkle (250°) - 3rd highest frequency (26x)
 *   - futureTense: violet (270°) - Lowest frequency (1x)
 */
const createGrammarColors = (variant: 'light' | 'dark' | 'sepia') => ({
  preposition: basePalette.grammar.amber[variant],
  possessive: basePalette.grammar.sage[variant],
  particle: basePalette.grammar.lime[variant],
  interrogative: basePalette.grammar.seafoam[variant],
  verbConjugation: basePalette.grammar.mintGreen[variant],
  negation: basePalette.grammar.olive[variant],
  subjectPrefix: basePalette.grammar.skyBlue[variant],
  plural: basePalette.grammar.yellowGreen[variant],
  demonstrative: basePalette.grammar.teal[variant],
  conjunction: basePalette.grammar.periwinkle[variant],
  futureTense: basePalette.grammar.violet[variant],
  definiteArticle: basePalette.grammar.golden[variant],
});

// =============================================================================
// THEME COLOR DEFINITIONS (Unchanged structure from original)
// =============================================================================

const lightColors: ThemeColors = {
  // Core brand colors
  background: basePalette.sage.lighter,
  text: basePalette.forest.darkest,
  secondaryText: basePalette.forest.medium,
  // Its own value rather than `forest.light` (3.96:1 on the page), which stays
  // the light theme's `icon`: a glyph needs 3:1, a 13pt caption needs 4.5:1.
  textTertiary: textHierarchy.light.tertiary,
  border: basePalette.sage.outlineLight,
  card: basePalette.pure.white,
  cardBorder: basePalette.sage.outlineLight,

  // Semantic colors
  error: basePalette.semantic.error,
  success: basePalette.semantic.success,
  warning: basePalette.semantic.warning,
  accent: basePalette.indigo.light, // Grammar accent (e.g., diacritics), not a status colour
  affix: basePalette.tint.primary,
  violet: basePalette.violet.light,

  // Text hierarchy. `text`, `secondaryText` and `textTertiary` are above; the
  // two content inks name what they paint and resolve to a tier.
  arabicText: basePalette.forest.darkest, // = text
  englishText: basePalette.forest.medium, // = secondaryText
  subtitleText: textHierarchy.light.subtitle,
  subtleLabelText: textHierarchy.light.subtleLabel,

  // Interactive elements
  tint: basePalette.tint.primary,
  tintBackground: withAlpha(basePalette.tint.primary, opacity.medium),
  onTint: basePalette.pure.white, // Text/icon color on tint backgrounds
  live: basePalette.tint.primary, // = tint: this theme has one accent
  onError: basePalette.pure.white, // Text/icon on an `error` fill (destructive buttons)
  onWarning: basePalette.pure.white, // Glyph on a `warning` fill: 4.94:1 (the dark ink is 2.99)
  // `forest.lighter` measured 2.1:1 against the light tab bar (elevation1,
  // #F8FAF9) — below the 3:1 floor for a glyph, let alone the 4.5:1 the label
  // beside it needs. `medium` reads 6.9:1, which is where Material 3 puts
  // `onSurfaceVariant` in a light scheme; the selected tab is still unmistakable
  // because it carries the tint pill, not just a lighter colour.
  tabIconDefault: basePalette.forest.medium,
  tabIconSelected: basePalette.tint.primary,
  tabLabelSelected: basePalette.tint.primary, // 4.7:1 on the light bar — already clears AA
  icon: basePalette.forest.light,
  chevron: basePalette.chevron.light,
  badge: basePalette.tint.primary,
  disabled: basePalette.disabled.universal,

  // Overlays
  transparent: basePalette.pure.transparent,
  borderOverlay: withAlpha(basePalette.tint.primary, opacity.border),
  backdropOverlay: withAlpha(basePalette.forest.dark, opacity.backdrop),

  // Elevation system
  shadow: basePalette.forest.dark,
  elevation0: elevation.light.level0,
  elevation1: elevation.light.level1,
  elevation2: elevation.light.level2,
  elevation3: elevation.light.level3,

  // Reading experience
  gradientOverlay: basePalette.sage.lighter, // Base color for image/background gradients

  // Navigation
  navigationRipple: withAlpha(basePalette.tint.primary, opacity.strong),

  // UI semantics
  progressIndicator: basePalette.tint.primary,
  progressBackground: withAlpha(basePalette.tint.primary, opacity.border),
  // The neutral `icon` ink: 4.26:1 on a card. It was `forest.lighter`, 2.19:1,
  // under the 3:1 a bar that reports a quantity needs — and the same in sepia.
  readingProgressIndicator: basePalette.forest.light,
  // A solid track in the border colour, as the dark theme's is solid. It was the
  // fill at 15% alpha, which on a white card is within a shade of the PAGE: the
  // bar runs along a card's bottom edge, so the track read as page showing
  // through and the card looked notched, with the fill hanging underneath it.
  readingProgressBackground: basePalette.sage.outlineLight,

  // Chart UI colors
  chartGrid: basePalette.charts.ui.grid,
  chartThreshold: basePalette.charts.ui.threshold,
  chartAccent: basePalette.chartAccent.light,

  // Utility colors
  modalIndicator: basePalette.forest.lighter,
  white: basePalette.pure.white,

  // Grammar color palette - see createGrammarColors() for role/color documentation
  grammar: createGrammarColors('light'),
} as const;

const darkColors: ThemeColors = {
  // Core brand colors
  background: basePalette.night.page,
  text: basePalette.night.white,
  secondaryText: textHierarchy.dark.secondary,
  textTertiary: textHierarchy.dark.tertiary,
  border: basePalette.night.outline,
  card: basePalette.night.card,
  cardBorder: basePalette.night.outline,

  // Semantic colors
  error: basePalette.semantic.errorDark,
  success: basePalette.semantic.successDark,
  warning: basePalette.semantic.warningDark,
  accent: basePalette.indigo.dark, // Grammar accent (e.g., diacritics), not a status colour
  affix: basePalette.affix.dark, // The other themes use their tint; here that is the ink itself
  violet: basePalette.violet.dark,

  // Text hierarchy
  arabicText: basePalette.night.white, // = text
  englishText: textHierarchy.dark.secondary, // = secondaryText
  subtitleText: textHierarchy.dark.subtitle,
  subtleLabelText: textHierarchy.dark.subtleLabel,

  // Interactive elements
  tint: basePalette.night.white,
  tintBackground: withAlpha(basePalette.night.white, opacity.medium),
  onTint: basePalette.night.void, // Dark ink on a lit fill: 17.8:1
  live: basePalette.night.white, // = tint: motion says what is happening now, not a hue
  onError: basePalette.night.void, // 7.1:1; the brick is light enough that dark outreads white
  onWarning: basePalette.night.void, // 12.0:1
  // 6.8:1 on the bar. The label reads off this token too, so it is set for text
  // rather than for the 3:1 a glyph alone would need.
  tabIconDefault: basePalette.night.icon,
  tabIconSelected: basePalette.night.white,
  tabLabelSelected: basePalette.night.white, // The lit one of four greys
  icon: basePalette.night.icon,
  chevron: basePalette.chevron.dark,
  // A grey, though the theme's fills are white: UIKit sets the number in white
  // whatever the fill. 5.2:1 under it, 3.1:1 on the bar.
  badge: basePalette.night.badge,
  disabled: basePalette.night.disabled,

  // Overlays
  transparent: basePalette.pure.transparent,
  borderOverlay: withAlpha(basePalette.night.white, opacity.border),
  backdropOverlay: withAlpha(basePalette.night.void, opacity.darkBackdrop),

  // Elevation system
  shadow: basePalette.night.void,
  elevation0: elevation.dark.level0,
  elevation1: elevation.dark.level1,
  elevation2: elevation.dark.level2,
  elevation3: elevation.dark.level3,

  // Reading experience
  // The page itself, as in the other themes. A black here darkened a cover past
  // the page it was fading into, and left a seam where the two met.
  gradientOverlay: basePalette.night.page,

  // Navigation
  navigationRipple: withAlpha(basePalette.night.white, opacity.active),

  // UI semantics
  progressIndicator: basePalette.night.data,
  progressBackground: withAlpha(basePalette.night.white, opacity.border),
  readingProgressIndicator: basePalette.night.data,
  readingProgressBackground: basePalette.night.outline, // Solid track, as in the other themes

  // Chart UI colors
  chartGrid: basePalette.charts.ui.gridDark,
  chartThreshold: basePalette.charts.ui.thresholdDark,
  chartAccent: basePalette.night.data,

  // Utility colors
  modalIndicator: basePalette.night.dim,
  white: basePalette.night.white,

  // Grammar color palette - see createGrammarColors() for role/color documentation
  grammar: createGrammarColors('dark'),
} as const;

const sepiaColors: ThemeColors = {
  // Core brand colors
  background: basePalette.autumn.paper.lighter,
  text: basePalette.autumn.darkest,
  secondaryText: basePalette.autumn.medium,
  // Its own value rather than `autumn.light` (4.44:1 on the page), which stays
  // the sepia `icon`.
  textTertiary: textHierarchy.sepia.tertiary,
  // `paper.outline`, not `paper.light`: `light` was also elevation1, so an
  // input's resting border was its own fill colour. See `autumnPaperOKLCH`.
  border: basePalette.autumn.paper.outline,
  card: basePalette.sepiaPure.white,
  cardBorder: basePalette.autumn.paper.outline,

  // Semantic colors
  error: basePalette.autumn.semantic.error,
  success: basePalette.autumn.semantic.success,
  warning: basePalette.autumn.semantic.warning,
  accent: basePalette.indigo.sepia, // Grammar accent (e.g., diacritics), not a status colour
  affix: basePalette.autumn.accent.primary,
  violet: basePalette.violet.sepia,

  // Text hierarchy
  arabicText: basePalette.autumn.darkest, // = text
  englishText: basePalette.autumn.medium, // = secondaryText
  subtitleText: textHierarchy.sepia.subtitle,
  subtleLabelText: textHierarchy.sepia.subtleLabel,

  // Interactive elements
  tint: basePalette.autumn.accent.primary,
  tintBackground: withAlpha(basePalette.autumn.accent.primary, opacity.medium),
  onTint: basePalette.sepiaPure.white, // Light text/icon on warm tint backgrounds
  live: basePalette.autumn.accent.primary, // = tint: this theme has one accent
  onError: basePalette.sepiaPure.white, // Text/icon on an `error` fill (destructive buttons)
  onWarning: basePalette.sepiaPure.white, // 5.37:1 on sepia warning (the dark ink is 3.09)
  // Same correction as the light theme: `autumn.lighter` is 2.5:1 on the sepia
  // tab bar (elevation1, `paper.raised`), `autumn.medium` is 8.7:1. See the
  // light theme's `tabIconDefault` for why the step is two rungs and not one.
  tabIconDefault: basePalette.autumn.medium,
  tabIconSelected: basePalette.autumn.accent.primary,
  // The tint, as in the other two themes: 4.73:1 on the sepia tab bar now that
  // the accent itself is pinned (see `autumnAccentOKLCH`). While the accent was
  // 4.10:1 this label had to borrow `autumn.dark` from the ink ramp, which left
  // sepia the one theme whose selected tab was two colours.
  tabLabelSelected: basePalette.autumn.accent.primary,
  icon: basePalette.autumn.light,
  chevron: basePalette.chevron.sepia,
  badge: basePalette.autumn.accent.primary,
  disabled: basePalette.disabled.universal,

  // Overlays
  transparent: basePalette.pure.transparent,
  borderOverlay: withAlpha(basePalette.autumn.accent.primary, opacity.border),
  backdropOverlay: withAlpha(basePalette.autumn.dark, opacity.backdrop),

  // Elevation system
  shadow: basePalette.autumn.dark,
  elevation0: elevation.sepia.level0,
  elevation1: elevation.sepia.level1,
  elevation2: elevation.sepia.level2,
  elevation3: elevation.sepia.level3,

  // Reading experience
  gradientOverlay: basePalette.autumn.paper.lighter, // Warm base for image/background gradients

  // Navigation
  navigationRipple: withAlpha(basePalette.autumn.accent.primary, opacity.strong),

  // UI semantics
  progressIndicator: basePalette.autumn.accent.primary,
  progressBackground: withAlpha(basePalette.autumn.accent.primary, opacity.border),
  readingProgressIndicator: basePalette.autumn.light, // 5.17:1 on a card (was `lighter`, 2.78:1)
  // Solid, in the border colour — see the light theme's.
  readingProgressBackground: basePalette.autumn.paper.outline,

  // Chart UI colors
  chartGrid: basePalette.charts.ui.gridSepia,
  chartThreshold: basePalette.charts.ui.thresholdSepia,
  chartAccent: basePalette.chartAccent.sepia,

  // Utility colors
  modalIndicator: basePalette.autumn.lighter,
  white: basePalette.sepiaPure.white,

  // Grammar color palette - see createGrammarColors() for role/color documentation
  grammar: createGrammarColors('sepia'),
} as const;

export const Colors = { light: lightColors, dark: darkColors, sepia: sepiaColors } as const;

export const Theme = {
  Light: 'light',
  Dark: 'dark',
  Sepia: 'sepia',
} as const;

export type Theme = (typeof Theme)[keyof typeof Theme];

/** What the theme picker offers: a theme, or the phone's own light/dark setting. */
export const SYSTEM_THEME = 'system';
export type ThemeChoice = Theme | typeof SYSTEM_THEME;

export type ColorName = keyof ThemeColors;

/**
 * The theme keys that hold a single colour.
 */
export type SolidColorName = {
  [K in keyof ThemeColors]: ThemeColors[K] extends string ? K : never;
}[keyof ThemeColors];
