/**
 * Theme options offered by the appearance picker.
 *
 * This is data, not a component — it lived at `components/ui/ThemePicker.tsx`,
 * a `.tsx` file containing no JSX.
 */

import type { SettingsPickerOption } from '@/components/ui/SettingsPicker';
import { SYSTEM_THEME, Theme, type ThemeChoice } from '@/constants/colors';
import { STRINGS } from '@/constants/strings';

/**
 * What the settings row says the current theme is.
 *
 * The poetic names stay in the picker, where each sits beside a swatch of its
 * own colours. On the row there is no such room, and "Birches in Spring" never
 * told anyone whether tapping it would take them light or dark.
 */
export const THEME_MODE_LABELS: Record<ThemeChoice, string> = {
  [Theme.Light]: STRINGS.THEME_MODE_LIGHT,
  [Theme.Dark]: STRINGS.THEME_MODE_DARK,
  [Theme.Sepia]: STRINGS.THEME_MODE_SEPIA,
  [SYSTEM_THEME]: STRINGS.THEME_MODE_SYSTEM,
};

/** The swatch is a picture, so the mode it shows is said out loud instead. */
const spoken = (title: string, id: Theme): string => `${title}. ${THEME_MODE_LABELS[id]}`;

export const THEME_OPTIONS: SettingsPickerOption<ThemeChoice>[] = [
  {
    id: Theme.Light,
    title: STRINGS.THEME_BIRCHES,
    accessibilityLabel: spoken(STRINGS.THEME_BIRCHES, Theme.Light),
    swatch: [Theme.Light],
  },
  {
    id: Theme.Dark,
    title: STRINGS.THEME_MIDNIGHT,
    accessibilityLabel: spoken(STRINGS.THEME_MIDNIGHT, Theme.Dark),
    swatch: [Theme.Dark],
  },
  {
    id: Theme.Sepia,
    title: STRINGS.THEME_AUTUMN,
    accessibilityLabel: spoken(STRINGS.THEME_AUTUMN, Theme.Sepia),
    swatch: [Theme.Sepia],
  },
  {
    id: SYSTEM_THEME,
    title: STRINGS.THEME_MODE_SYSTEM,
    accessibilityLabel: `${STRINGS.THEME_MODE_SYSTEM}. ${STRINGS.THEME_SYSTEM_A11Y}`,
    swatch: [Theme.Light, Theme.Dark],
  },
];
