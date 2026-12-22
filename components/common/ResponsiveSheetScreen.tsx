import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SheetGrabber } from '@/components/common/SheetGrabber';
import { getSheetContentStyle, SheetScreen } from '@/components/common/SheetScreen';
import { LAYOUT, SCROLLABLE_SHEET_DETENT } from '@/constants/layout';
import { useTextLayout } from '@/hooks/ui/useTextLayout';

const DEFAULT_LARGE_TEXT_DETENTS = [SCROLLABLE_SHEET_DETENT];

/** Fit ordinary text; give large text a bounded native sheet with a scroll path. */
export function ResponsiveSheetScreen({
  children,
  largeTextDetents = DEFAULT_LARGE_TEXT_DETENTS,
  testID,
}: {
  children: ReactNode;
  /** For a sheet short enough that the default would open mostly empty. */
  largeTextDetents?: number[];
  testID?: string;
}) {
  const { crowded } = useTextLayout();
  const { bottom } = useSafeAreaInsets();
  if (!crowded) return <SheetScreen>{children}</SheetScreen>;

  // Native form sheets require the ScrollView directly under the screen.
  return (
    <>
      <Stack.Screen options={{ sheetAllowedDetents: largeTextDetents }} />
      <ScrollView
        testID={testID}
        style={LAYOUT.COMMON_STYLES.CONTAINER}
        contentContainerStyle={getSheetContentStyle(bottom)}
      >
        <SheetGrabber />
        {children}
      </ScrollView>
    </>
  );
}
