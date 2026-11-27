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
 * Sage Backgrounds - Neutral green-tinted surfaces
 * Dark mode: deep backgrounds with ~4% lightness steps from darkest → medium,
 * plus an `outline` tier (+0.04 above medium) reserved for borders so they
 * remain distinct from elevation3 surfaces.
 * Higher chroma (0.020-0.026) for visible sage tint on dark backgrounds.
 * Hue range: 151-167° (subtle green tint)
 */
const sageOKLCH = {
  darkest: { l: 0.145, c: 0.02, h: 160.0 }, // Dark background (elevation0)
  dark: { l: 0.185, c: 0.022, h: 158.0 }, // +4% L step (elevation1 / cards)
  mediumDark: { l: 0.225, c: 0.024, h: 156.0 }, // +4% L step (elevation2)
  medium: { l: 0.265, c: 0.026, h: 155.0 }, // +4% L step (elevation3 / tooltips)
  outline: { l: 0.305, c: 0.022, h: 154.0 }, // +4% above medium — dedicated dark-mode border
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
 * Tint Colors - Primary interactive sage
 * Hue range: 151-156° (sage green)
 * Chroma is raised slightly so interactive elements remain distinct from surfaces.
 */
const tintOKLCH = {
  // Lightness is pinned by contrast, not by taste. At the previous 0.5624 this
  // resolved to #568066, which put a filled button's white label at 4.46:1 and
  // an outlined/ghost label on the page at 4.15:1 — both under the 4.5:1 WCAG
  // AA floor for normal text. 0.54 lands them at 4.86 and 4.51. Anything
  // lighter fails again, so raise this only with the numbers rechecked.
  primary: { l: 0.54, c: 0.0622, h: 156.2 }, // Vibrant sage for light mode
  primaryDark: { l: 0.7323, c: 0.085, h: 151.5 }, // Higher chroma so CTAs pop on deep dark surfaces
} as const;

/**
 * Disabled State - Universal across themes
 * Desaturated mid-tone for inactive elements
 * Follows Material Design 3 and iOS HIG best practices
 */
const disabledOKLCH = {
  universal: { l: 0.55, c: 0.014, h: 160 }, // Desaturated grey-green; ~4:1 against dark elevation1 buttons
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
  errorDark: { l: 0.6427, c: 0.18, h: 28.8 }, // Slightly toned down so it doesn't dominate next to success
  success: { l: 0.53, c: 0.12, h: 151.8 }, // 4.60:1 on the page (was 0.5498, 4.23:1)
  successDark: { l: 0.6728, c: 0.13, h: 152.1 }, // Balanced against errorDark for symmetric semantic weight
  warning: { l: 0.55, c: 0.125, h: 70 }, // 4.59:1 on the page (was L 0.65 / 84°, 3.02:1)
  warningDark: { l: 0.76, c: 0.11, h: 88.4 }, // Maintains dark mode hierarchy
} as const;

/**
 * Chart Accent - Vivid azure data-ink for charts
 * High-chroma blue so data lines and points pop against card surfaces where
 * the low-chroma sage tint reads as dull. The one azure left in the theme: an
 * `info` status colour used to share the hue and had no caller.
 * Validated ≥3:1 contrast + OKLCH chroma floor against each theme's card.
 */
const chartAccentOKLCH = {
  light: { l: 0.5, c: 0.13, h: 230 }, // Vivid azure on white card
  dark: { l: 0.66, c: 0.125, h: 228 }, // Bright azure on dark sage card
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
  dark: { l: 0.72, c: 0.14, h: 300 }, // Light purple for dark mode visibility
  sepia: { l: 0.5, c: 0.1, h: 320 }, // Muted purple-pink for sepia
} as const;

/**
 * Indigo - Deep blue tones for future tense
 * Hue range: 260-270° (indigo blue)
 * Represents forward motion and temporal progression
 */
const indigoOKLCH = {
  light: { l: 0.52, c: 0.11, h: 265 }, // Rich indigo for light mode
  dark: { l: 0.68, c: 0.13, h: 265 }, // Lighter indigo for dark mode
  sepia: { l: 0.48, c: 0.09, h: 270 }, // Muted blue-purple for sepia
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
  black: { l: 0.04, c: 0.005, h: 150.9 }, // Near-true black for deep shadows, OLED-friendly gradients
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
 * Hue range: 50-270° (golden → green → cyan → blue → purple-violet) - Extended sage-centric harmony
 * 12 perceptually distinct colors with 15-25° spacing for visual clarity
 * Common co-occurring pairs get 40°+ separation (definiteArticle↔preposition = 40°)
 * Lightness adjusts per theme: light (0.515-0.555), dark (0.6-0.7), sepia (0.495-0.53)
 * Chroma alternates high/low in the green band (125-200°) for perceptual distinction
 *
 * The light and sepia lightnesses are set by contrast, not taste: every colour
 * here paints body-size English in the word sheet as well as the Arabic, so each
 * must clear WCAG AA 4.5:1 on its own page background. They previously sat at
 * 0.52-0.62 / 0.5-0.6, where ten of the twelve landed between 3.2:1 and 4.5:1 —
 * legible as large Arabic, under the bar as a gloss. Hue and chroma are
 * untouched, so the palette's relationships are unchanged; the closest pair is
 * still periwinkle/violet in sepia at the same 19.1 RGB as before. Dark cleared
 * AA everywhere but for olive on a sheet (see its entry) and is otherwise left
 * alone. `themeContrast.test.ts` now holds all twelve in all three themes.
 */
const grammarOKLCH = {
  golden: {
    light: { l: 0.555, c: 0.11, h: 50 },
    dark: { l: 0.68, c: 0.11, h: 50 },
    sepia: { l: 0.53, c: 0.09, h: 53 },
  },
  amber: {
    light: { l: 0.545, c: 0.12, h: 90 },
    dark: { l: 0.66, c: 0.12, h: 90 },
    sepia: { l: 0.525, c: 0.1, h: 93 },
  },
  lime: {
    light: { l: 0.54, c: 0.13, h: 110 },
    dark: { l: 0.7, c: 0.13, h: 110 },
    sepia: { l: 0.52, c: 0.11, h: 113 },
  },
  olive: {
    light: { l: 0.52, c: 0.14, h: 125 },
    // 0.61, not the 0.6 its high-chroma neighbours take: at 0.6 this one hue
    // was 4.49:1 on elevation2, the sheet the word gloss is set on.
    dark: { l: 0.61, c: 0.14, h: 125 },
    sepia: { l: 0.5, c: 0.12, h: 128 },
  },
  yellowGreen: {
    light: { l: 0.54, c: 0.08, h: 140 },
    dark: { l: 0.7, c: 0.08, h: 140 },
    sepia: { l: 0.515, c: 0.06, h: 142 },
  },
  sage: {
    light: { l: 0.52, c: 0.14, h: 155 },
    dark: { l: 0.6, c: 0.14, h: 155 },
    sepia: { l: 0.5, c: 0.12, h: 157 },
  },
  mintGreen: {
    light: { l: 0.535, c: 0.08, h: 170 },
    dark: { l: 0.7, c: 0.08, h: 170 },
    sepia: { l: 0.515, c: 0.06, h: 172 },
  },
  seafoam: {
    light: { l: 0.515, c: 0.14, h: 185 },
    dark: { l: 0.6, c: 0.14, h: 185 },
    sepia: { l: 0.495, c: 0.12, h: 187 },
  },
  teal: {
    light: { l: 0.535, c: 0.08, h: 200 },
    dark: { l: 0.7, c: 0.08, h: 200 },
    sepia: { l: 0.52, c: 0.06, h: 202 },
  },
  skyBlue: {
    light: { l: 0.54, c: 0.1, h: 225 },
    dark: { l: 0.66, c: 0.1, h: 225 },
    sepia: { l: 0.52, c: 0.08, h: 227 },
  },
  periwinkle: {
    light: { l: 0.545, c: 0.09, h: 250 },
    dark: { l: 0.68, c: 0.09, h: 250 },
    sepia: { l: 0.525, c: 0.07, h: 252 },
  },
  violet: {
    light: { l: 0.55, c: 0.08, h: 270 },
    dark: { l: 0.66, c: 0.08, h: 270 },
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
 *   dark       107       93         81          69          58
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
    // Even 6% lightness steps, four tiers. `secondary` used to share
    // `subtitle`'s 0.93, which left the dark theme's secondary text Lc 93
    // against 80 in the light theme: an English gloss was set almost as bright
    // as the Arabic it explains, and the two were told apart by size alone.
    // At 0.87 it is 13.4:1 on the page.
    //
    // The ladder also used to run one step further, to a `subtleLabel` at
    // 0.69. WCAG scores that 7.15:1 and the eye does not: it was Lc 48, on the
    // 13pt stat-tile labels. 0.75 is the floor; do not add a tier below it.
    subtitle: { l: 0.93, c: 0.014, h: 157.0 },
    secondary: { l: 0.87, c: 0.014, h: 157.0 },
    tertiary: { l: 0.81, c: 0.014, h: 157.0 },
    subtleLabel: { l: 0.75, c: 0.014, h: 157.0 },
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
const tint = convertFlatPalette(tintOKLCH);
const disabled = convertFlatPalette(disabledOKLCH);
const semantic = convertFlatPalette(semanticOKLCH);
const chartAccent = convertFlatPalette(chartAccentOKLCH);
const violet = convertFlatPalette(violetOKLCH);
const indigo = convertFlatPalette(indigoOKLCH);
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
  tint,
  disabled,
  semantic,
  violet,
  indigo,
  coral,
  pure,
  autumn,
  sepiaPure,
  grammar,
  chartAccent,
  charts: {
    ui: {
      grid: sage.light,
      // One step above the L 0.185 card so the grid stays recessive (was
      // sage.medium — two steps up, competing with the data line)
      gridDark: sage.mediumDark,
      gridSepia: autumn.paper.light,
      threshold: forest.lighter,
      thresholdDark: forest.light,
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
  shadow: 0.75,
  darkBackdrop: 0.7, // Dark-mode modal scrim — opaque enough to obscure content, light enough to feel modern
  modal: 0.92,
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
    level0: basePalette.sage.darkest,
    level1: basePalette.sage.dark,
    level2: basePalette.sage.mediumDark,
    level3: basePalette.sage.medium,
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
// CARD OVERLAY FACTORY
// =============================================================================

/**
 * The scrim over a card's image and the text laid on it, for one theme.
 *
 * The gradient (pre-computed for performance) darkens toward the bottom for
 * text readability on images, ending on the card surface itself. The overlay
 * text stays light in every theme because it always sits on that scrim.
 *
 * @param darkest - The scrim's hue, faded in from fully transparent
 * @param dark - The solid colour the scrim ends on
 * @param white - The theme's white, for the overlay text
 */
const createCardOverlay = (darkest: string, dark: string, white: string) => ({
  cardGradient: [
    withAlpha(darkest, 0),
    withAlpha(darkest, opacity.medium),
    withAlpha(darkest, opacity.modal),
    dark,
  ] as const,
  cardOverlayHeading: white,
  cardOverlayAuthor: withAlpha(white, opacity.shadow),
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
  disabled: basePalette.disabled.universal,
  disabledButtonBg: basePalette.sage.light, // Disabled filled button surface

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
  toastBorder: basePalette.pure.transparent, // No border needed in light mode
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

  // Card image scrim and the text laid on it
  ...createCardOverlay(basePalette.sage.darkest, basePalette.sage.dark, basePalette.pure.white),

  // Utility colors
  modalIndicator: basePalette.forest.lighter,
  white: basePalette.pure.white,

  // Grammar color palette - see createGrammarColors() for role/color documentation
  grammar: createGrammarColors('light'),
} as const;

const darkColors: ThemeColors = {
  // Core brand colors
  background: basePalette.sage.darkest,
  text: basePalette.pure.white,
  secondaryText: textHierarchy.dark.secondary,
  textTertiary: textHierarchy.dark.tertiary,
  border: basePalette.sage.outline,
  card: basePalette.sage.dark,
  cardBorder: basePalette.sage.outline,

  // Semantic colors
  error: basePalette.semantic.errorDark,
  success: basePalette.semantic.successDark,
  warning: basePalette.semantic.warningDark,
  accent: basePalette.indigo.dark, // Grammar accent (e.g., diacritics), not a status colour
  violet: basePalette.violet.dark,

  // Text hierarchy
  arabicText: basePalette.pure.white, // = text
  englishText: textHierarchy.dark.secondary, // = secondaryText
  subtitleText: textHierarchy.dark.subtitle,
  subtleLabelText: textHierarchy.dark.subtleLabel,

  // Interactive elements
  tint: basePalette.tint.primaryDark,
  tintBackground: withAlpha(basePalette.tint.primaryDark, opacity.medium),
  onTint: basePalette.pure.black, // Dark text/icon on lighter tint in dark mode
  onError: basePalette.pure.black, // Dark error is light enough that black outreads white on it
  onWarning: basePalette.pure.black, // 9.75:1 on dark warning (white is 2.15)
  // Raised a second rung (medium → light → lighter) now that the label reads off
  // this token too. `forest.light` is 4.6:1 on the dark bar, which the icon could
  // carry but which would have *dimmed* the label: it was inheriting the platform
  // default and sitting at 10.9:1. `lighter` is 8.3:1, so unifying the two channels
  // improves the icon without spending the label's legibility to do it.
  tabIconDefault: basePalette.forest.lighter,
  tabIconSelected: basePalette.tint.primaryDark,
  tabLabelSelected: basePalette.tint.primaryDark, // 8.1:1 on the dark bar
  icon: basePalette.forest.lighter, // Palette-based for consistency (matches light/sepia pattern)
  disabled: basePalette.disabled.universal,
  disabledButtonBg: elevation.dark.level1, // Elevated surface for ~3:1 contrast with disabled text

  // Overlays
  transparent: basePalette.pure.transparent,
  borderOverlay: withAlpha(basePalette.tint.primaryDark, opacity.border),
  backdropOverlay: withAlpha(basePalette.sage.darkest, opacity.darkBackdrop),

  // Elevation system
  shadow: basePalette.pure.black,
  elevation0: elevation.dark.level0,
  elevation1: elevation.dark.level1,
  elevation2: elevation.dark.level2,
  elevation3: elevation.dark.level3,

  // Reading experience
  toastBorder: basePalette.sage.outline, // Subtle border for toast visibility on dark surfaces
  gradientOverlay: basePalette.pure.black, // True-black overlay base for image/background gradients

  // Navigation
  navigationRipple: withAlpha(basePalette.tint.primaryDark, opacity.active),

  // UI semantics
  progressIndicator: basePalette.tint.primaryDark,
  progressBackground: withAlpha(basePalette.tint.primaryDark, opacity.border),
  readingProgressIndicator: basePalette.forest.light, // L: 0.576 — visible on elevation1 cards
  readingProgressBackground: basePalette.sage.medium, // Solid track; alpha-blended forest.light was near-invisible

  // Chart UI colors
  chartGrid: basePalette.charts.ui.gridDark,
  chartThreshold: basePalette.charts.ui.thresholdDark,
  chartAccent: basePalette.chartAccent.dark,

  // Card image scrim and the text laid on it
  ...createCardOverlay(basePalette.sage.darkest, basePalette.sage.dark, basePalette.pure.white),

  // Utility colors
  modalIndicator: basePalette.forest.light,
  white: basePalette.pure.white,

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
  disabled: basePalette.disabled.universal,
  disabledButtonBg: basePalette.autumn.paper.light, // Disabled filled button surface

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
  toastBorder: basePalette.pure.transparent, // No border needed in sepia mode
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

  // Card image scrim and the text laid on it
  ...createCardOverlay(
    basePalette.autumn.darkest,
    basePalette.autumn.dark,
    basePalette.sepiaPure.white,
  ),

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

export type ColorName = keyof ThemeColors;

/**
 * The theme keys that hold a single colour.
 *
 * `ColorName` covers every key, including `cardGradient` (an array) and
 * `grammar` (a nested map). Anything that assigns a theme value straight to a
 * `color` / `backgroundColor` style wants this narrower type instead — with
 * `ColorName` those two keys typecheck and then fail at runtime, which is why
 * ThemedText carries a `typeof color === 'string'` guard that silently renders
 * uncoloured text.
 */
export type SolidColorName = {
  [K in keyof ThemeColors]: ThemeColors[K] extends string ? K : never;
}[keyof ThemeColors];
