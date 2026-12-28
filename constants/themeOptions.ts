/** The themes offered in Settings, in the words both the row and its menu use. */

import { SYSTEM_THEME, Theme, type ThemeChoice } from '@/constants/colors';
import { STRINGS } from '@/constants/strings';

export const THEME_MODE_LABELS: Record<ThemeChoice, string> = {
  [SYSTEM_THEME]: STRINGS.THEME_MODE_SYSTEM,
  [Theme.Light]: STRINGS.THEME_MODE_LIGHT,
  [Theme.Dark]: STRINGS.THEME_MODE_DARK,
  [Theme.Sepia]: STRINGS.THEME_MODE_SEPIA,
};

const THEME_ORDER: readonly ThemeChoice[] = [SYSTEM_THEME, Theme.Light, Theme.Dark, Theme.Sepia];

export const THEME_OPTIONS = THEME_ORDER.map(id => ({ id, title: THEME_MODE_LABELS[id] }));
