import { router } from 'expo-router';

import { SettingsCard, SettingsMenuCard, SettingsSection } from '@/components/account';
import { ARABIC_FONT_DISPLAY_NAMES } from '@/constants/arabicFontOptions';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { THEME_OPTIONS } from '@/constants/themeOptions';
import { useStorageSettings } from '@/hooks/account';
import { useSelectedTheme } from '@/hooks/theme/useThemeDetection';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import { selectArabicFont, selectHapticsEnabled, setHapticsEnabled } from '@/store/settingsSlice';
import { setTheme } from '@/store/themeSlice';
import { formatBytes } from '@/utils/cacheUtils';

/** How the app looks and feels, and the room it takes. */
export const AppSection = () => {
  const dispatch = useAppDispatch();
  const theme = useSelectedTheme();
  // Through the selectors, not the raw fields: a font or a flag stored by another
  // build would otherwise show as something the app does not do.
  const arabicFont = useAppSelectorShallow(selectArabicFont);
  const hapticsEnabled = useAppSelectorShallow(selectHapticsEnabled);
  const { cacheSize, voiceSize } = useStorageSettings();

  return (
    <SettingsSection title={STRINGS.APP_SECTION}>
      <SettingsMenuCard
        icon="color-palette-outline"
        label={STRINGS.THEME}
        options={THEME_OPTIONS}
        value={theme}
        onSelect={choice => dispatch(setTheme(choice))}
      />
      <SettingsCard
        icon="text"
        label={STRINGS.ARABIC_FONT}
        rightType="text-chevron"
        rightText={ARABIC_FONT_DISPLAY_NAMES[arabicFont]}
        onPress={() => router.push(ROUTE_PATHS.ACCOUNT_FONT_SELECTOR)}
      />
      <SettingsCard
        icon="phone-portrait-outline"
        label={STRINGS.HAPTICS}
        rightType="toggle"
        toggleValue={hapticsEnabled}
        onToggleChange={enabled => dispatch(setHapticsEnabled(enabled))}
      />
      <SettingsCard
        icon="layers-outline"
        label={STRINGS.STORAGE}
        rightType="text-chevron"
        rightText={formatBytes(cacheSize + voiceSize, 0)}
        onPress={() => router.push(ROUTE_PATHS.ACCOUNT_STORAGE)}
      />
    </SettingsSection>
  );
};

AppSection.displayName = 'AppSection';
