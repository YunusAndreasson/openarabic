import { BottomSheetHeader } from '@/components/common/BottomSheetHeader';
import {
  BrandedBottomSheet,
  SheetBottomInset,
  type BrandedBottomSheetMethods,
} from '@/components/ui/BrandedBottomSheet';
import { TabSheet } from '@/components/ui/TabSheet';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { BottomSheetView } from '@gorhom/bottom-sheet';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { todayAt } from '@/utils/dateTimeUtils';

export interface TimePickerProps {
  isVisible: boolean;
  onClose: () => void;
  onTimeSet: (hour: number, minute: number) => void;
  initialHour?: number;
  initialMinute?: number;
}

export function TimePicker({
  isVisible,
  onClose,
  onTimeSet,
  initialHour,
  initialMinute,
}: TimePickerProps) {
  const colors = useColors();
  const colorScheme = useNativeColorScheme();

  const sheetRef = useRef<BrandedBottomSheetMethods>(null);

  // Read once per opening: the caller mounts this only while it is open, so a
  // time that was scrolled to and then dismissed is not waiting next time.
  const [selectedDate, setSelectedDate] = useState(() => todayAt(initialHour, initialMinute));

  const handleDateChange = (_event: unknown, date: Date) => {
    setSelectedDate(date);
  };

  const handleConfirm = () => {
    onTimeSet(selectedDate.getHours(), selectedDate.getMinutes());
    // `onClose` follows once the sheet is down, which is when the caller unmounts it.
    sheetRef.current?.close();
  };

  return (
    <TabSheet>
      <BrandedBottomSheet ref={sheetRef} isVisible={isVisible} onClose={onClose}>
        <BottomSheetView>
          <BottomSheetHeader title={STRINGS.REMINDER_TIME_TITLE} />

          <View style={styles.pickerContainer}>
            {/* No textColor equivalent in @expo/ui — themeVariant carries the same
              intent, pinning the wheel to the app's theme rather than the
              system's (the two diverge whenever the user forces a theme). */}
            <DateTimePicker
              value={selectedDate}
              mode="time"
              display="spinner"
              onValueChange={handleDateChange}
              style={styles.picker}
              accentColor={colors.tint}
              themeVariant={colorScheme}
            />
          </View>

          <View style={styles.actions}>
            <ThemedButton fullWidth title={STRINGS.SET_TIME} onPress={handleConfirm} />
          </View>
          <SheetBottomInset />
        </BottomSheetView>
      </BrandedBottomSheet>
    </TabSheet>
  );
}

TimePicker.displayName = 'TimePicker';

const styles = StyleSheet.create({
  actions: {
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    marginTop: LAYOUT.SPACING.LARGE,
  },
  picker: {
    height: MIN_TOUCH_TARGET.LARGE * 4 + LAYOUT.SPACING.LARGE,
    width: '100%',
  },
  pickerContainer: {
    marginBottom: LAYOUT.SPACING.MEDIUM,
    marginTop: LAYOUT.SPACING.MEDIUM,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: LAYOUT.SPACING.LARGE,
  },
});
