import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';

import { LAYOUT } from '@/constants/layout';
import { useMiniPlayerOverlap } from '@/hooks/audio/useMiniPlayerClearance';

// The native screen knows the actual large-title and tab bar heights on iOS.
// Android's tab navigator already excludes both bars from the content area.
const edges = { top: Platform.OS === 'ios', bottom: Platform.OS === 'ios' };

type Props = Pick<ScrollViewProps, 'refreshControl' | 'testID'> & { children: ReactNode };

/** Centre short content in the visible area and let large text scroll. */
export function CenteredTabState({ children, ...props }: Props) {
  const overlap = useMiniPlayerOverlap();
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      <ScrollView
        {...props}
        style={styles.screen}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, { paddingBottom: LAYOUT.SPACING.LARGE + overlap }]}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: LAYOUT.SPACING.LARGE,
  },
});
