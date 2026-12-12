import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSheetContentStyle, SheetScreen } from '@/components/common/SheetScreen';
import { LAYOUT, SCROLLABLE_SHEET_DETENT } from '@/constants/layout';
import { useTextLayout } from '@/hooks/ui/useTextLayout';

/** Fit ordinary text; give large text a bounded native sheet with a scroll path. */
export function ResponsiveSheetScreen({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const { crowded } = useTextLayout();
  const { bottom } = useSafeAreaInsets();
  if (!crowded) return <SheetScreen>{children}</SheetScreen>;

  // Native form sheets require the ScrollView directly under the screen.
  return (
    <>
      <Stack.Screen options={{ sheetAllowedDetents: [SCROLLABLE_SHEET_DETENT] }} />
      <ScrollView
        testID={testID}
        style={LAYOUT.COMMON_STYLES.CONTAINER}
        contentContainerStyle={getSheetContentStyle(bottom)}
      >
        {children}
      </ScrollView>
    </>
  );
}
