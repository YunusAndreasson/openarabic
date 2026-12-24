import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { isInkTint, mixColors } from '@/utils/colorUtils';

interface Choice<T> {
  value: T;
  label: string;
  /** Spoken in full where the label leans on what is around it ("15"). */
  accessibilityLabel?: string;
}

interface ChoiceBarProps<T extends string | number> {
  accessibilityLabel: string;
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * A few short values side by side, all in view, one of them on.
 *
 * Boxed, where `SegmentedControl` is bare text over a list: this is a control in
 * its own right, and the box says it can be pressed. A tap applies at once.
 */
export function ChoiceBar<T extends string | number>({
  accessibilityLabel,
  choices,
  value,
  onChange,
}: ChoiceBarProps<T>) {
  const colors = useColors();

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      style={[styles.bar, { backgroundColor: colors.elevation2 }]}
    >
      {choices.map(choice => (
        <Segment
          key={choice.value}
          choice={choice}
          selected={choice.value === value}
          onSelect={() => onChange(choice.value)}
        />
      ))}
    </View>
  );
}

/** Tint in the chosen segment's fill; an ink tint shows from its first percent. */
const SELECTED_TINT = 0.16;
const SELECTED_INK_TINT = 0.1;

function Segment<T>({
  choice,
  selected,
  onSelect,
}: {
  choice: Choice<T>;
  selected: boolean;
  onSelect: () => void;
}) {
  const colors = useColors();
  const { handlePress } = useButtonPress({ onPress: onSelect, hapticType: 'selection' });
  const fill = mixColors(
    colors.elevation2,
    colors.tint,
    isInkTint(colors) ? SELECTED_INK_TINT : SELECTED_TINT,
  );

  return (
    <Pressable
      accessibilityLabel={choice.accessibilityLabel ?? choice.label}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.segment,
        { borderColor: selected ? colors.tint : 'transparent' },
        selected && { backgroundColor: fill },
        pressed && styles.pressed,
      ]}
      onPress={handlePress}
    >
      <ThemedText
        colorName={selected ? 'text' : 'secondaryText'}
        type="label"
        weight={selected ? 'medium' : 'normal'}
      >
        {choice.label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    flexDirection: 'row',
    // At the largest text sizes the choices take a second line, not a smaller target.
    flexWrap: 'wrap',
  },
  segment: {
    alignItems: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET.MEDIUM,
    paddingHorizontal: LAYOUT.SPACING.SMALL,
  },
  pressed: LAYOUT.COMMON_STYLES.PRESSED,
});
