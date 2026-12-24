import { BottomSheetView } from '@gorhom/bottom-sheet';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ArabicSizeSlider } from '@/components/account/ArabicSizeSlider';
import { ThemedText } from '@/components/primitives/ThemedText';
import { BrandedBottomSheet } from '@/components/ui';
import { SheetBottomInset } from '@/components/ui/BrandedBottomSheet';
import type { ArabicFontOption } from '@/constants/arabicFontOptions';
import { getArabicTextStyle, LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useArabicFontSelector } from '@/hooks/account/useArabicFontSelector';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { isInkTint, mixColors } from '@/utils/colorUtils';

import { ReaderPressable } from './ReaderPressable';

interface ReaderTextSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

/**
 * Reading size and face, over the text they change. The article stays undimmed
 * behind it, because the article is the preview.
 */
export function ReaderTextSheet({ isVisible, onClose }: ReaderTextSheetProps) {
  const { selectedFont, selectedFontSize, fontOptions, selectFont, setFontSize } =
    useArabicFontSelector();

  return (
    <BrandedBottomSheet clearBackdrop isVisible={isVisible} onClose={onClose}>
      <BottomSheetView>
        <View style={styles.size}>
          <ArabicSizeSlider size={selectedFontSize} onChange={setFontSize} />
        </View>
        <ScrollView
          horizontal
          accessibilityLabel={STRINGS.ARABIC_FONT}
          accessibilityRole="radiogroup"
          contentContainerStyle={styles.faces}
          showsHorizontalScrollIndicator={false}
        >
          {fontOptions.map(option => (
            <Face
              key={option.name}
              option={option}
              selected={option.name === selectedFont}
              onSelect={() => selectFont(option.name)}
            />
          ))}
        </ScrollView>
        <SheetBottomInset />
      </BottomSheetView>
    </BrandedBottomSheet>
  );
}

/** One word with a joined letter, a tail and its vowels: enough to tell the faces apart. */
const FACE_SAMPLE = 'كِتَابِي';
const FACE_SAMPLE_SIZE = LAYOUT.TYPOGRAPHY.SCALE.XXLARGE;
/** Tint in the chosen face's fill; an ink tint shows from its first percent. */
const SELECTED_TINT = 0.16;
const SELECTED_INK_TINT = 0.1;

function Face({
  option,
  selected,
  onSelect,
}: {
  option: ArabicFontOption;
  selected: boolean;
  onSelect: () => void;
}) {
  const colors = useColors();
  const { handlePress } = useButtonPress({ onPress: onSelect, hapticType: 'selection' });

  return (
    <ReaderPressable
      accessibilityLabel={`${option.displayName}. ${option.description}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[
        styles.face,
        {
          backgroundColor: selected
            ? mixColors(
                colors.elevation2,
                colors.tint,
                isInkTint(colors) ? SELECTED_INK_TINT : SELECTED_TINT,
              )
            : colors.elevation2,
          borderColor: selected ? colors.tint : colors.elevation2,
        },
      ]}
      onPress={() => handlePress()}
    >
      <ThemedText
        colorName="arabicText"
        style={getArabicTextStyle(FACE_SAMPLE_SIZE, {}, option.name)}
        type="arabic"
      >
        {FACE_SAMPLE}
      </ThemedText>
      <ThemedText colorName={selected ? 'text' : 'secondaryText'} type="caption">
        {option.displayName}
      </ThemedText>
    </ReaderPressable>
  );
}

const styles = StyleSheet.create({
  size: {
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    paddingBottom: LAYOUT.SPACING.LARGE,
  },
  faces: {
    gap: LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
  },
  face: {
    alignItems: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH_TARGET.LARGE * 2,
    minWidth: MIN_TOUCH_TARGET.LARGE * 2,
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
});
