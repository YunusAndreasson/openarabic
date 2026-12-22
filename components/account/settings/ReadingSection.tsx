import { memo, useCallback } from 'react';
import { router } from 'expo-router';

import { SettingsCard, SettingsSection } from '@/components/account';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/SegmentedControl';
import type { ArabicFontName } from '@/constants/fonts';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import {
  selectArabicFont,
  selectArabicFontSize,
  selectWordTapShowsTooltip,
  setWordTapShowsTooltip,
} from '@/store/settingsSlice';
import { fillTemplate } from '@/utils/fillTemplate';

const FONT_DISPLAY_NAMES: Record<ArabicFontName, string> = {
  'NotoSansArabic-Regular': 'Noto Sans',
  DigitalKhattNewMadinaRegular: 'Madina',
  'Amiri-Regular': 'Amiri',
  'ScheherazadeNew-Regular': 'Scheherazade',
  'NotoNastaliqUrdu-Regular': 'Nastaliq',
};

type WordTapView = 'popup' | 'card';

const WORD_TAP_OPTIONS: readonly SegmentedControlOption<WordTapView>[] = [
  { value: 'popup', label: STRINGS.WORD_TAP_POPUP },
  { value: 'card', label: STRINGS.WORD_TAP_FULL_CARD },
];

/**
 * Reading settings — how an article looks and behaves under the finger.
 *
 * The Arabic row carries the reading size as well as the face. The size lives
 * on the sub-screen, which meant the one setting people go looking for was
 * invisible from the settings screen entirely.
 */
export const ReadingSection = memo(({ onReset }: { onReset?: () => void }) => {
  const dispatch = useAppDispatch();

  // Through the selectors, not the raw fields: an unknown persisted font or an
  // out-of-range size would otherwise print here as something the picker can't
  // show as selected.
  const currentArabicFont = useAppSelectorShallow(selectArabicFont);
  const currentArabicFontSize = useAppSelectorShallow(selectArabicFontSize);
  const wordTapShowsTooltip = useAppSelectorShallow(selectWordTapShowsTooltip);

  const arabicTextValue = fillTemplate(STRINGS.ARABIC_TEXT_VALUE, {
    font: FONT_DISPLAY_NAMES[currentArabicFont],
    size: currentArabicFontSize,
  });

  const handleFontPress = useCallback(() => {
    router.push(ROUTE_PATHS.ACCOUNT_FONT_SELECTOR);
  }, []);

  const handleWordTapChange = useCallback(
    (view: WordTapView) => {
      dispatch(setWordTapShowsTooltip(view === 'popup'));
    },
    [dispatch],
  );

  return (
    <SettingsSection title={STRINGS.READING_SECTION}>
      <SettingsCard
        icon="text"
        label={STRINGS.ARABIC_FONT}
        rightType="text-chevron"
        rightText={arabicTextValue}
        onPress={handleFontPress}
      />
      <SettingsCard
        icon="chatbubble-ellipses-outline"
        label={STRINGS.WORD_TAP_PREVIEW}
        rightType="custom"
        rightComponent={
          <SegmentedControl
            accessibilityLabel={STRINGS.WORD_TAP_PREVIEW}
            options={WORD_TAP_OPTIONS}
            value={wordTapShowsTooltip ? 'popup' : 'card'}
            onChange={handleWordTapChange}
          />
        }
      />
      {onReset && (
        <SettingsCard icon="refresh" label={STRINGS.RESET_READING_PROGRESS} onPress={onReset} />
      )}
    </SettingsSection>
  );
});

ReadingSection.displayName = 'ReadingSection';
