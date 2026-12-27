import { BaseCard } from '@/components/common/BaseCard';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { isInkTint, mixColors } from '@/utils/colorUtils';
import { selectionFeedback } from '@/utils/haptics';

/** Tint in the chosen card's fill. Mixed, not alpha: a wash vanishes at night. */
const SELECTED_TINT = 0.16;
/** An ink tint lifts the fill from its first percent; the white outline does the rest. */
const SELECTED_INK_TINT = 0.06;

interface OptionCardProps {
  children: ReactNode;
  selected: boolean;
  onPress: () => void;
  /** Spoken name — include the subtitle, since selection is the whole point. */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  /** Padding and layout inside the touch target. */
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * A one-of-N choice. The shared mark communicates selection without relying
 * on colour; padding belongs inside the pressable so the whole card responds.
 */
export const OptionCard = ({
  children,
  selected,
  onPress,
  accessibilityLabel,
  style,
  contentStyle,
}: OptionCardProps) => {
  const colors = useColors();
  // Like the app's other choices, and only when the choice changes.
  const handlePress = () => {
    if (!selected) selectionFeedback();
    onPress();
  };

  return (
    <BaseCard
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      elevation="none"
      contentStyle={[styles.content, contentStyle]}
      style={[
        styles.card,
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
        style,
      ]}
      onPress={handlePress}
    >
      <View style={styles.body}>{children}</View>
      <Icon
        accessible={false}
        importantForAccessibility="no"
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        color={selected ? colors.tint : colors.textTertiary}
        size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
      />
    </BaseCard>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
  },
  content: {
    minHeight: MIN_TOUCH_TARGET.MEDIUM,
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
    padding: LAYOUT.CARD.PADDING.COMPACT,
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
});

OptionCard.displayName = 'OptionCard';
