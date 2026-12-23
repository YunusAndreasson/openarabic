import { useState, type ComponentType, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable as RNPressable, StyleSheet, View } from 'react-native';

import { LIST_PRESS_DELAY_MS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress, type HapticType } from '@/hooks/ui/useButtonPress';
import type { PressableLikeProps } from '@/types/ui/base.types';
import { pressedWash } from '@/utils/colorUtils';

interface ListRowProps extends Pick<
  PressableLikeProps,
  'accessibilityActions' | 'onAccessibilityAction'
> {
  children: ReactNode;
  /** Makes the row pressable. Omit for a static row. */
  onPress?: () => void;
  /**
   * Draw a hairline rule under the row.
   *
   * Rows across the app used three different mechanisms for this — a
   * `ListSeparator`, an inline `borderBottomWidth`, and a `borderColor` threaded
   * through as a prop — so the same visual line came in three weights.
   */
  divider?: boolean;
  /** Vertical breathing room (default: 'MEDIUM'). */
  density?: 'compact' | 'comfortable';
  /**
   * Haptic weight on press. Defaults to 'none' — a row that navigates is not
   * an event. Pass 'selection' for a row that *does* something, especially
   * something destructive.
   */
  hapticType?: HapticType;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link';
  style?: StyleProp<ViewStyle>;
  /**
   * The pressable a pressable row renders. React Native's by default; a row
   * inside a gesture-handler swipeable passes gesture-handler's, which
   * negotiates with the swipe's native pan (see WordListRow). The same seam
   * `BaseCard` and `GlassIconButton` offer, and the press lock comes with the
   * row either way.
   */
  PressableComponent?: ComponentType<PressableLikeProps>;
}

/**
 * A horizontal row of content — label + value, icon + label + chevron, word +
 * meaning + action.
 *
 * Five screens each declared their own version of the same
 * `flexDirection: 'row'` + `alignItems: 'center'` + gap + vertical padding
 * block, and the dictionary, word-detail and revisit screens — three views of
 * the same data — disagreed on all three numbers.
 */
export const ListRow = ({
  children,
  onPress,
  divider = false,
  density = 'comfortable',
  hapticType = 'none',
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  accessibilityRole = 'button',
  style,
  PressableComponent = RNPressable,
}: ListRowProps) => {
  const colors = useColors();
  const { handlePress } = useButtonPress({ onPress, hapticType });
  const [pressed, setPressed] = useState(false);

  const rowStyle = [
    styles.row,
    density === 'compact' ? styles.compact : styles.comfortable,
    divider && {
      borderBottomWidth: LAYOUT.BORDER.WIDTH.HAIRLINE,
      borderBottomColor: colors.border,
    },
    style,
  ];

  // A static row still announces its label when it has one. `accessible` is
  // what makes that true: a bare `accessibilityLabel` on a View is ignored by
  // both platforms unless the view is an accessibility element, so without it
  // the label was silently dropped — which is exactly what happened to the
  // "no words" phrasing on an empty band row in the practice sheets.
  if (!onPress) {
    return (
      <View
        accessible={accessibilityLabel ? true : undefined}
        accessibilityLabel={accessibilityLabel}
        style={rowStyle}
      >
        {children}
      </View>
    );
  }

  return (
    <PressableComponent
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={rowStyle}
      {...(PressableComponent === RNPressable && { unstable_pressDelay: LIST_PRESS_DELAY_MS })}
      onPress={handlePress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      {/* The highlight reaches past the row's content on both sides, so a press
          lights a padded row instead of a box cut flush to the first letter. It
          answers on both platforms, which is why there is no ripple. */}
      {pressed ? (
        <View style={[styles.highlight, { backgroundColor: pressedWash(colors.text) }]} />
      ) : null}
      {children}
    </PressableComponent>
  );
};

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    left: -LAYOUT.SPACING.SMALL,
    right: -LAYOUT.SPACING.SMALL,
  },
  comfortable: {
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },
  compact: {
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
});

ListRow.displayName = 'ListRow';
