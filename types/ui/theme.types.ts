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
  accent: string;
  /** A second prefix whose role colour is taken. The classifier calls it `tint`. */
  affix: string;
  violet: string;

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

  // Grammar color palette - dedicated educational colors for grammar concepts
  grammar: {
    preposition: string;
    possessive: string;
    particle: string;
    interrogative: string;
    verbConjugation: string;
    negation: string;
    subjectPrefix: string;
    plural: string;
    demonstrative: string;
    conjunction: string;
    futureTense: string;
    definiteArticle: string;
  };
}

export type GrammarColorName = keyof ThemeColors['grammar'];
