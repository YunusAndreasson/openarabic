import { BrandedBottomSheet, SheetBottomInset } from '@/components/ui/BrandedBottomSheet';
import { TabSheet } from '@/components/ui/TabSheet';
import { Icon, type IconName } from '@/components/ui/Icon';
import { ThemeSwatch } from '@/components/ui/ThemeSwatch';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { StyleSheet, View } from 'react-native';

import { BottomSheetHeader } from '@/components/common/BottomSheetHeader';
import { OptionCard } from '@/components/common/OptionCard';
import { ThemedText } from '@/components/primitives/ThemedText';
import type { Theme } from '@/constants/colors';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';

export interface SettingsPickerOption<T> {
  id: T;
  title: string;
  subtitle?: string;
  /** Only where the picture tells the options apart. */
  icon?: IconName;
  /** The theme an option turns on, shown in its own colours. */
  swatch?: readonly Theme[];
  /** Spoken name, where the row shows part of it as a picture. */
  accessibilityLabel?: string;
}

export interface SettingsPickerProps<T> {
  isVisible: boolean;
  onClose: () => void;
  title: string;
  options: SettingsPickerOption<T>[];
  /** Currently selected value */
  selectedValue?: T;
  /** Selection callback */
  onSelect: (value: T) => void;
}

function SettingsPickerComponent<T>({
  isVisible,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
}: SettingsPickerProps<T>) {
  const colors = useColors();

  // Get the current value - with proper fallback to first option if undefined
  const currentValue =
    selectedValue !== undefined && selectedValue !== null ? selectedValue : options[0]?.id;

  return (
    <TabSheet>
      <BrandedBottomSheet isVisible={isVisible} onClose={onClose}>
        <BottomSheetScrollView bounces={false}>
          <BottomSheetHeader title={title} />

          {/* Options */}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={title}
            style={styles.optionsContainer}
          >
            {options.map(option => {
              const isSelected = currentValue === option.id;

              return (
                <OptionCard
                  key={String(option.id)}
                  accessibilityLabel={
                    option.accessibilityLabel ??
                    (option.subtitle ? `${option.title}. ${option.subtitle}` : option.title)
                  }
                  selected={isSelected}
                  contentStyle={styles.optionCard}
                  onPress={() => onSelect(option.id)}
                >
                  <View style={styles.cardContent}>
                    {option.swatch && <ThemeSwatch themes={option.swatch} />}
                    {option.icon && (
                      <Icon
                        name={option.icon}
                        size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
                        color={colors.secondaryText}
                      />
                    )}
                    <View style={styles.optionContent}>
                      {/* Body ink whether or not it is selected. The selected title
                        used to turn tint, which on the card's own tinted fill
                        was 4.4:1 — and a fourth mark for one state that the
                        border, the fill and the check already carry. */}
                      <ThemedText type="body">{option.title}</ThemedText>
                      {option.subtitle && (
                        <ThemedText
                          type="caption"
                          colorName="secondaryText"
                          style={styles.optionSubtitle}
                        >
                          {option.subtitle}
                        </ThemedText>
                      )}
                    </View>
                  </View>
                </OptionCard>
              );
            })}
          </View>
          <SheetBottomInset />
        </BottomSheetScrollView>
      </BrandedBottomSheet>
    </TabSheet>
  );
}

// Export component (memo not used for generic components)
export const SettingsPicker = SettingsPickerComponent;

const styles = StyleSheet.create({
  optionsContainer: {
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    gap: LAYOUT.SPACING.SMALL,
  },
  // One line or two, the row keeps the same insets and grows only by the line.
  optionCard: {
    minHeight: MIN_TOUCH_TARGET.LARGE + LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
  },
  cardContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  optionContent: {
    flex: 1,
  },
  optionSubtitle: {
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.NORMAL,
  },
});
