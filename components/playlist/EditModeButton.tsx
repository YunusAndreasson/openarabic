import { Stack } from 'expo-router';
import { memo } from 'react';
import { Platform } from 'react-native';

import { TransparentHeaderButton } from '@/components/ui';
import { FONTS } from '@/constants/fonts';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useEditMode } from '@/hooks/ui/useEditMode';
import { usePressLock } from '@/hooks/ui/usePressLock';
import type { EditModeType } from '@/store/editModeSlice';
import { selectionFeedback } from '@/utils/haptics';

interface EditModeButtonProps {
  /**
   * The type of edit mode this button controls
   */
  type: EditModeType;
}

/**
 * Toggles reorder/delete mode for a populated playlist.
 *
 * iOS: the words "Edit" and "Done", as a native bar button. Apple asks for a
 * symbol on every bar item except this one, which no symbol says well. Android:
 * Material's pencil, then a check.
 *
 * Mounted like `HeaderPrimaryAction`: by the screen on iOS, where it adds itself
 * to the header, and as a header view on Android.
 *
 * Lives here rather than in `components/ui` because it reads playlist state and
 * Redux directly; a `components/ui` component should be driveable by props alone.
 */
const EditModeButtonComponent = ({ type }: EditModeButtonProps) => {
  // `editMode` directly. It went through useOptimistic + startTransition, but
  // the toggle is a synchronous Redux dispatch: the store value is already the
  // new one on the next render, so there was nothing to be optimistic about.
  const { editMode, toggle } = useEditMode(type);
  const colors = useColors();
  // A native bar button has no press lock or haptic of its own.
  const handleBarPress = usePressLock(() => {
    selectionFeedback();
    toggle();
  });
  const accessibilityLabel = editMode ? STRINGS.EDIT_MODE_DONE_A11Y : STRINGS.EDIT_MODE_START_A11Y;

  if (Platform.OS === 'ios') {
    return (
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          accessibilityLabel={accessibilityLabel}
          // Regular to start, semibold to finish, as the system's own Edit does.
          style={{
            color: colors.text,
            fontFamily: editMode ? FONTS.ENGLISH_SEMIBOLD : FONTS.ENGLISH,
            fontWeight: editMode ? '600' : '400',
          }}
          onPress={handleBarPress}
        >
          {editMode ? STRINGS.DONE : STRINGS.EDIT}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
    );
  }

  return (
    <TransparentHeaderButton
      accessibilityLabel={accessibilityLabel}
      icon={editMode ? 'checkmark-circle' : 'pencil'}
      iconColor={editMode ? colors.tint : undefined}
      onPress={toggle}
    />
  );
};

export const EditModeButton = memo(EditModeButtonComponent);

EditModeButton.displayName = 'EditModeButton';
