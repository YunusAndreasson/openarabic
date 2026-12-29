import { BottomSheetView } from '@gorhom/bottom-sheet';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ArabicSizeSlider } from '@/components/account/ArabicSizeSlider';
import { ThemedText } from '@/components/primitives/ThemedText';
import { BrandedBottomSheet } from '@/components/ui';
import { ChoiceBar } from '@/components/ui/ChoiceBar';
import { SheetBottomInset } from '@/components/ui/BrandedBottomSheet';
import type { ArabicFontOption } from '@/constants/arabicFontOptions';
import { getArabicTextStyle, LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useArabicFontSelector } from '@/hooks/account/useArabicFontSelector';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectReaderEnglish, setReaderEnglish, type ReaderEnglish } from '@/store/settingsSlice';
import { selectedFill } from '@/utils/colorUtils';

import { ReaderPressable } from './ReaderPressable';

interface ReaderTextSheetProps {
  isVisible: boolean;
  onClose: () => void;
}

/**
 * Reading size, face and how much English, over the text they change. The article stays undimmed
 * behind it, because the article is the preview.
 */
export function ReaderTextSheet({ isVisible, onClose }: ReaderTextSheetProps) {
  const { selectedFont, selectedFontSize, fontOptions, selectFont, setFontSize } =
    useArabicFontSelector();
  const english = useAppSelector(selectReaderEnglish);
  const dispatch = useAppDispatch();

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
        <View style={styles.english}>
          <ThemedText type="overline">{STRINGS.READER_ENGLISH}</ThemedText>
          <ChoiceBar
            accessibilityLabel={STRINGS.READER_ENGLISH}
            choices={ENGLISH_CHOICES}
            value={english}
            onChange={choice => dispatch(setReaderEnglish(choice))}
          />
          <ThemedText type="caption">{ENGLISH_HINTS[english]}</ThemedText>
        </View>
        <SheetBottomInset />
      </BottomSheetView>
    </BrandedBottomSheet>
  );
}

const ENGLISH_CHOICES: readonly { value: ReaderEnglish; label: string }[] = [
  { value: 'full', label: STRINGS.READER_ENGLISH_FULL },
  { value: 'notes', label: STRINGS.READER_ENGLISH_NOTES },
  { value: 'tap', label: STRINGS.READER_ENGLISH_TAP },
];

const ENGLISH_HINTS: Record<ReaderEnglish, string> = {
  full: STRINGS.READER_ENGLISH_FULL_HINT,
  notes: STRINGS.READER_ENGLISH_NOTES_HINT,
  tap: STRINGS.READER_ENGLISH_TAP_HINT,
};

/** One word with a joined letter, a tail and its vowels: enough to tell the faces apart. */
const FACE_SAMPLE = 'كِتَابِي';
const FACE_SAMPLE_SIZE = LAYOUT.TYPOGRAPHY.SCALE.XXLARGE;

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
          backgroundColor: selected ? selectedFill(colors) : colors.elevation2,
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
  english: {
    gap: LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    paddingTop: LAYOUT.SPACING.XLARGE,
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
