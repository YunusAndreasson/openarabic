import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';

interface Props {
  children?: ReactNode;
  /** The button, always in reach at the bottom of the screen. */
  action?: ReactNode;
  testID?: string;
}

/**
 * What follows the last card: a message a little above the middle, one way on.
 * Its lead is a share of the screen, so a card that arrives late grows the
 * message downwards and moves nothing that is already being read.
 */
export function SessionEnd({ children, action, testID }: Props) {
  const colors = useColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.elevation0 }]} testID={testID}>
      <View style={styles.lead} pointerEvents="none" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.message}
        alwaysBounceVertical={false}
      >
        {children}
      </ScrollView>
      {action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: LAYOUT.SPACING.XLARGE,
    paddingBottom: LAYOUT.SPACING.XLARGE + LAYOUT.SPACING.LARGE,
  },
  lead: { height: '20%', flexShrink: 10_000 },
  scroll: { width: '100%', flexGrow: 1, flexShrink: 1 },
  message: {
    alignSelf: 'center',
    alignItems: 'center',
    width: '100%',
    maxWidth: LAYOUT.REVIEW.COMPLETION.CONTENT_MAX_WIDTH,
    paddingVertical: LAYOUT.SPACING.XLARGE,
  },
  action: { width: '100%', maxWidth: LAYOUT.REVIEW.COMPLETION.CONTENT_MAX_WIDTH },
});
