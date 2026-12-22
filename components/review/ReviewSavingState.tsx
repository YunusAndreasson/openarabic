import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { TextLink } from '@/components/ui/TextLink';
import { TIMING_CONFIG, TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';

const ENTERING = FadeIn.duration(TIMING_CONFIG.FAST.duration);

/**
 * Between the last card and the completion screen, while its grade is saved.
 *
 * That usually takes under a second, so the message waits: shown at once it
 * flashed past unread on every session. A slow or failed save still says so.
 */
export function ReviewSavingState({ failed, onDone }: { failed: boolean; onDone: () => void }) {
  const colors = useColors();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), TIMING_CONSTANTS.REVIEW_SAVING_NOTICE_DELAY);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {(failed || slow) && (
        <Animated.View entering={ENTERING} style={styles.message}>
          <ThemedText align="center">
            {failed ? STRINGS.REVIEW_UNSAVED : STRINGS.REVIEW_SAVING}
          </ThemedText>
          <TextLink label={STRINGS.DONE} onPress={onDone} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: LAYOUT.SPACING.XLARGE,
  },
  message: { alignItems: 'center', gap: LAYOUT.SPACING.MEDIUM },
});
