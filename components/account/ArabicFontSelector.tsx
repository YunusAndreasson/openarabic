import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BaseCard, OptionCard } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS, getArabicTextStyle } from '@/constants/layout';
import type { ArabicFontOption } from '@/constants/arabicFontOptions';
import { useArabicFontSelector } from '@/hooks/account/useArabicFontSelector';
import type { ArabicFontName } from '@/store/settingsSlice';

import { ArabicSizeSlider } from './ArabicSizeSlider';

interface FontPreviewCardProps {
  option: ArabicFontOption;
  isSelected: boolean;
  fontSize: number;
  onSelect: (fontName: ArabicFontName) => void;
}

function FontPreviewCard({ option, isSelected, fontSize, onSelect }: FontPreviewCardProps) {
  const handlePress = () => {
    onSelect(option.name);
  };

  return (
    <OptionCard
      contentStyle={styles.fontOption}
      accessibilityLabel={`${option.displayName}. ${option.description}`}
      selected={isSelected}
      onPress={handlePress}
    >
      <View style={styles.fontHeader}>
        <ThemedText type="bodyBold">{option.displayName}</ThemedText>
        <ThemedText style={styles.fontDescription} type="caption">
          {option.description}
        </ThemedText>
      </View>

      {/* The whole Arabic style is derived from `fontSize`, not just the size.
          `type="arabic"` sizes its line box from the *persisted* size, which the
          slider only writes on release — so overriding the size alone left every
          preview mid-drag with a line box built for the old size, shearing the
          tops off the harakat in all four fully-vocalized samples. */}
      <ThemedText
        colorName="arabicText"
        style={[getArabicTextStyle(fontSize, {}, option.name), styles.previewText]}
        type="arabic"
      >
        {option.previewText}
      </ThemedText>
    </OptionCard>
  );
}

FontPreviewCard.displayName = 'FontPreviewCard';

export const ArabicFontSelector = () => {
  const insets = useSafeAreaInsets();
  const { selectedFont, selectedFontSize, fontOptions, selectFont, setFontSize } =
    useArabicFontSelector();
  // The samples follow the finger; the stored size waits for it to lift.
  const [previewSize, setPreviewSize] = useState<number>(selectedFontSize);

  const scrollContentStyle = {
    gap: LAYOUT.SPACING.SMALL,
    paddingBottom: insets.bottom + LAYOUT.SPACING.XLARGE,
  };

  return (
    <View style={styles.container}>
      <BaseCard style={styles.sliderCard}>
        <ArabicSizeSlider size={previewSize} onPreview={setPreviewSize} onChange={setFontSize} />
      </BaseCard>

      <ScrollView
        contentContainerStyle={scrollContentStyle}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {fontOptions.map(option => (
          <FontPreviewCard
            key={option.name}
            isSelected={selectedFont === option.name}
            fontSize={previewSize}
            option={option}
            onSelect={selectFont}
          />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  sliderCard: {
    padding: LAYOUT.SPACING.LARGE,
    marginBottom: LAYOUT.SPACING.SMALL,
  },
  scrollView: {
    flex: 1,
  },
  // The mark sits on the name's line, clear of the sample below it.
  fontOption: {
    alignItems: 'flex-start',
  },
  // Each script on its own side: the name reads from the left, the sample from
  // the right.
  fontHeader: {
    marginBottom: LAYOUT.SPACING.SMALL,
  },
  fontDescription: {
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.NORMAL,
  },
  previewText: {
    textAlign: 'right',
    writingDirection: 'rtl',
    minHeight: LAYOUT.CARD.HEIGHT.LIST_ITEM,
    textAlignVertical: 'center',
  },
});
