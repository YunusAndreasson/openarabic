import { Icon } from '@/components/ui';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { TIMING_CONFIG } from '@/constants/animation';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { showAlert } from '@/utils/showAlert';

export interface DragHandleProps {
  onLongPress: () => void;
  moveEarlier?: () => void;
  moveLater?: () => void;
  delayLongPress: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export const DragHandle = ({
  onLongPress,
  moveEarlier,
  moveLater,
  delayLongPress = TIMING_CONFIG.FAST.duration,
  style,
  testID,
  accessibilityLabel = STRINGS.PLAYLIST_A11Y_REORDER,
}: DragHandleProps) => {
  const colors = useColors();

  function showReorderActions() {
    showAlert(
      accessibilityLabel,
      undefined,
      [
        { text: STRINGS.CANCEL, style: 'cancel' },
        ...(moveEarlier ? [{ text: STRINGS.PLAYLIST_MOVE_EARLIER, onPress: moveEarlier }] : []),
        ...(moveLater ? [{ text: STRINGS.PLAYLIST_MOVE_LATER, onPress: moveLater }] : []),
      ],
      { cancelable: true },
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessible={Boolean(moveEarlier || moveLater)}
      accessibilityActions={[
        ...(moveEarlier ? [{ name: 'earlier', label: STRINGS.PLAYLIST_MOVE_EARLIER }] : []),
        ...(moveLater ? [{ name: 'later', label: STRINGS.PLAYLIST_MOVE_LATER }] : []),
      ]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'earlier') moveEarlier?.();
        if (nativeEvent.actionName === 'later') moveLater?.();
      }}
      style={({ pressed }) => [styles.container, pressed && styles.pressed, style]}
      onPress={moveEarlier || moveLater ? showReorderActions : undefined}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      testID={testID}
    >
      <Icon
        name="reorder-three"
        size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
        color={colors.secondaryText}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // The glyph starts on the page gutter, in line with the title above the list.
  pressed: LAYOUT.COMMON_STYLES.PRESSED,
  container: {
    alignItems: 'flex-start',
    height: MIN_TOUCH_TARGET.LARGE,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
});
