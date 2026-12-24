/**
 * A complete `ThemeColors` for tests.
 *
 * Four util suites each carried a byte-identical ~50-line `mockColors` literal
 * annotated `: ThemeColors` that did not satisfy it — they declared a `primary`
 * key the theme has never had and omitted roughly half the real ones. Because
 * `__tests__` was never type-checked, nothing said so.
 *
 * Values are placeholders: these suites assert on which colour a segment gets,
 * not on the hex itself, so what matters is that every key exists.
 */
import { MOCK_GRAMMAR_COLORS } from '@/__tests__/setup/mockGrammarColors';
import type { ThemeColors } from '@/types/ui/theme.types';

export const createThemeColorsMock = (overrides: Partial<ThemeColors> = {}): ThemeColors => ({
  background: '#FFFFFF',
  text: '#000000',
  secondaryText: '#6B7280',
  textTertiary: '#9CA3AF',
  border: '#E5E7EB',
  card: '#F9FAFB',
  cardBorder: '#E5E7EB',
  error: '#DC2626',
  success: '#059669',
  warning: '#F59E0B',
  englishText: '#000000',
  arabicText: '#1F2937',

  subtitleText: '#4B5563',
  subtleLabelText: '#9CA3AF',

  tint: '#4A9B6F',
  tintBackground: '#E8F5EF',
  live: '#4A9B6F',
  onTint: '#FFFFFF',
  onError: '#FFFFFF',
  onWarning: '#000000',
  tabIconDefault: '#9CA3AF',
  tabIconSelected: '#4A9B6F',
  tabLabelSelected: '#4A9B6F',
  badge: '#4A9B6F',
  icon: '#6B7280',
  chevron: '#6B7280',
  disabled: '#D1D5DB',
  transparent: 'transparent',
  borderOverlay: 'rgba(0,0,0,0.08)',
  shadow: '#000000',
  elevation0: '#FFFFFF',
  elevation1: '#FAFAFA',
  elevation2: '#F5F5F5',
  elevation3: '#EFEFEF',
  white: '#FFFFFF',
  accent: '#7C3AED',
  affix: '#4A9B6F', // The tint, as in the light theme
  violet: '#8B5CF6',

  modalIndicator: '#D1D5DB',

  backdropOverlay: 'rgba(0,0,0,0.4)',
  gradientOverlay: 'rgba(0,0,0,0.35)',

  navigationRipple: 'rgba(0,0,0,0.12)',

  progressIndicator: '#4A9B6F',
  progressBackground: '#E5E7EB',
  readingProgressIndicator: '#4A9B6F',
  readingProgressBackground: '#E5E7EB',

  chartGrid: '#E5E7EB',
  chartThreshold: '#9CA3AF',
  chartAccent: '#4A9B6F',

  grammar: MOCK_GRAMMAR_COLORS,

  ...overrides,
});
