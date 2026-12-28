import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { todayAt } from '@/utils/dateTimeUtils';

import { SettingsCard } from './SettingsCard';

export interface ReminderTimeCardProps {
  hour: number;
  minute: number;
  onTimeSet: (hour: number, minute: number) => void;
}

/** iOS: the system's own time field, in the row. It sets the time as it turns. */
export function ReminderTimeCard({ hour, minute, onTimeSet }: ReminderTimeCardProps) {
  const colors = useColors();
  const colorScheme = useNativeColorScheme();

  return (
    <SettingsCard
      icon="time-outline"
      label={STRINGS.REMINDER_TIME}
      rightType="custom"
      rightComponent={
        <DateTimePicker
          value={todayAt(hour, minute)}
          mode="time"
          display="compact"
          accentColor={colors.tint}
          themeVariant={colorScheme}
          onValueChange={(_event, date) => onTimeSet(date.getHours(), date.getMinutes())}
        />
      }
    />
  );
}
