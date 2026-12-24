import { Host, TimePickerDialog } from '@expo/ui/jetpack-compose';
import { useCallback } from 'react';

import { useColors } from '@/hooks/theme/useColors';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { isInkTint } from '@/utils/colorUtils';
import { todayAt } from '@/utils/dateTimeUtils';
import type { TimePickerProps } from './TimePicker';

export type { TimePickerProps } from './TimePicker';

export function TimePicker({
  isVisible,
  onClose,
  onTimeSet,
  initialHour,
  initialMinute,
}: TimePickerProps) {
  const colors = useColors();
  const colorScheme = useNativeColorScheme();

  const handleValueChange = useCallback(
    (date: Date) => {
      onTimeSet(date.getHours(), date.getMinutes());
      onClose();
    },
    [onClose, onTimeSet],
  );

  // Material grows a palette from the seed's hue, at a strength of its own. An
  // ink tint has no hue, and the one Material finds in it is an olive: name each
  // part instead.
  const inkColors = isInkTint(colors)
    ? {
        color: colors.tint,
        elementColors: {
          containerColor: colors.elevation2,
          clockDialColor: colors.elevation1,
          clockDialContentColor: colors.text,
          clockDialSelectedContentColor: colors.onTint,
          selectorColor: colors.tint,
          periodSelectorBorderColor: colors.border,
          periodSelectorContainerColor: colors.elevation2,
          periodSelectorContentColor: colors.secondaryText,
          periodSelectorSelectedContainerColor: colors.tint,
          periodSelectorSelectedContentColor: colors.onTint,
          timeSelectorContainerColor: colors.elevation1,
          timeSelectorContentColor: colors.secondaryText,
          timeSelectorSelectedContainerColor: colors.tint,
          timeSelectorSelectedContentColor: colors.onTint,
        },
      }
    : undefined;

  if (!isVisible) return null;

  // The community adapter follows the device theme on Android. Use its native
  // dialog directly so an app-selected theme and accent reach the Compose host.
  return (
    <Host colorScheme={colorScheme} seedColor={colors.tint}>
      <TimePickerDialog
        {...inkColors}
        initialDate={todayAt(initialHour, initialMinute).toISOString()}
        onDateSelected={handleValueChange}
        onDismissRequest={onClose}
      />
    </Host>
  );
}

TimePicker.displayName = 'TimePicker';
