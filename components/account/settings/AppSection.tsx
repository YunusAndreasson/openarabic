import { memo, useCallback } from 'react';

import { WidgetSettingsEntry } from '@/components/widget/WidgetOffer';
import { useWidgetOffer } from '@/hooks/onboarding/useWidgetOffer';
import { SettingsCard, SettingsSection } from '@/components/account';
import { THEME_MODE_LABELS } from '@/constants/themeOptions';
import { STRINGS } from '@/constants/strings';
import { useSelectedTheme } from '@/hooks/theme/useThemeDetection';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import { selectHapticsEnabled, setHapticsEnabled } from '@/store/settingsSlice';

interface AppSectionProps {
  guest: boolean;
  /** Open the theme picker */
  onThemePress: () => void;
  /**
   * Clear cached audio, articles and query data. Absent when there is nothing
   * to clear: the row then only reports "Nothing to clear" and takes no press.
   */
  onClearCachePress?: () => void;
  /** Formatted cache size, or the "nothing to clear" copy */
  cacheSizeText: string;
}

/**
 * App-wide settings — the ones that aren't about reading, practising or
 * listening in particular.
 */
export const AppSection = memo<AppSectionProps>(
  ({ guest, onThemePress, onClearCachePress, cacheSizeText }) => {
    const dispatch = useAppDispatch();
    const surface = guest ? 'guest_settings' : 'settings';
    const widget = useWidgetOffer(surface);
    const currentTheme = useSelectedTheme();
    // Through the selector, not the raw field: the flag is absent from state
    // persisted before it existed, and reading it directly rendered this toggle
    // as off for every such install (while haptics were, correctly, on).
    const hapticsEnabled = useAppSelectorShallow(selectHapticsEnabled);

    const currentThemeText = THEME_MODE_LABELS[currentTheme];

    const handleHapticsToggle = useCallback(
      (enabled: boolean) => {
        dispatch(setHapticsEnabled(enabled));
      },
      [dispatch],
    );

    return (
      <SettingsSection title={STRINGS.APP_SECTION}>
        <SettingsCard
          icon="color-palette-outline"
          label={STRINGS.THEME}
          rightType="text-chevron"
          rightText={currentThemeText}
          onPress={onThemePress}
        />
        <SettingsCard
          icon="phone-portrait-outline"
          label={STRINGS.HAPTICS}
          rightType="toggle"
          toggleValue={hapticsEnabled}
          onToggleChange={handleHapticsToggle}
        />
        {widget.show && <WidgetSettingsEntry surface={surface} placed={widget.placed} />}
        <SettingsCard
          icon="trash-outline"
          label={STRINGS.CLEAR_CACHE}
          subtitle={cacheSizeText}
          rightType="none"
          onPress={onClearCachePress}
        />
      </SettingsSection>
    );
  },
);

AppSection.displayName = 'AppSection';
