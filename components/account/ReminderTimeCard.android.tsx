import { useState } from 'react';

import { STRINGS } from '@/constants/strings';
import { formatTimeOfDay, todayAt } from '@/utils/dateTimeUtils';

import { ClockDialog } from './ClockDialog';
import type { ReminderTimeCardProps } from './ReminderTimeCard';
import { SettingsCard } from './SettingsCard';

export type { ReminderTimeCardProps } from './ReminderTimeCard';

/** Android: the time in the row, and Material's clock over the screen to change it. */
export function ReminderTimeCard({ hour, minute, onTimeSet }: ReminderTimeCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <SettingsCard
        icon="time-outline"
        label={STRINGS.REMINDER_TIME}
        rightType="text-chevron"
        rightText={formatTimeOfDay(todayAt(hour, minute))}
        onPress={() => setIsOpen(true)}
      />
      {isOpen && (
        <ClockDialog
          hour={hour}
          minute={minute}
          onClose={() => setIsOpen(false)}
          onTimeSet={onTimeSet}
        />
      )}
    </>
  );
}
