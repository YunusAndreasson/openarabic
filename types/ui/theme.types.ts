export interface ThemeColors {
  background: string;
  text: string;
  secondaryText: string;
  textTertiary: string;
  border: string;
  card: string;
  cardBorder: string;
  error: string;
  success: string;
  warning: string;
  englishText: string;
  arabicText: string;

  subtitleText: string;
  subtleLabelText: string;

  tint: string;
  tintBackground: string;
  /** What is happening now: playing, listening, a streak. Never a control at rest. */
  live: string;
  onTint: string;
  onError: string;
  onWarning: string;
  tabIconDefault: string;
  tabIconSelected: string;
  tabLabelSelected: string;
  icon: string;
  /** The disclosure chevron: a graphic, quieter than every text ink. */
  chevron: string;
  /** The tab badge's fill. Always carries white: UIKit offers no badge ink. */
  badge: string;
  disabled: string;
  transparent: string;
  borderOverlay: string;
  shadow: string;
  elevation0: string;
  elevation1: string;
  elevation2: string;
  elevation3: string;
  white: string;

  modalIndicator: string;

  backdropOverlay: string;
  gradientOverlay: string;

  navigationRipple: string;

  progressIndicator: string;
  progressBackground: string;
  readingProgressIndicator: string;
  readingProgressBackground: string;

  // Chart UI colors
  chartGrid: string;
  chartThreshold: string;
  chartAccent: string;

  /** One colour for each thing a part of an Arabic word can do. */
  grammar: Record<GrammarRole, string>;
}

/** What a part does in its word, whatever its place there. */
export type GrammarRole =
  /** ال "the" */
  | 'article'
  /** بِـ "with", فِي "in" */
  | 'preposition'
  /** وَ "and", فَـ "so" */
  | 'conjunction'
  /** Attached, whoever isn't doing it: ـهُ "him", "his" */
  | 'pronoun'
  /** Who does it: يَـ "he", ـتُ "I", هُوَ "he" */
  | 'subject'
  /** ـَيْنِ "two", ـُونَ and ـَات "-s" */
  | 'number'
  /** لَا, لَمْ "not" */
  | 'negation'
  /** The small words: إِنَّ "indeed", مَا "what", هَذَا "this", سَـ "will" */
  | 'particle';
