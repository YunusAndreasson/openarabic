import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { SessionEnd } from '@/components/review/SessionEnd';
import { TIMING_CONFIG, TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';

const ENTERING = FadeIn.duration(TIMING_CONFIG.FAST.duration);

/**
 * Between the last card and the completion screen, while its grade is saved.
 *
 * That usually takes under a second, so the message waits: shown at once it
 * flashed past unread on every session. A slow or failed save still says so.
 */
export function ReviewSavingState({ failed, onDone }: { failed: boolean; onDone: () => void }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), TIMING_CONSTANTS.REVIEW_SAVING_NOTICE_DELAY);
    return () => clearTimeout(timer);
  }, []);

  if (!failed && !slow) return <SessionEnd />;
  return (
    <Animated.View entering={ENTERING} style={styles.fill}>
      <SessionEnd
        action={<ThemedButton title={STRINGS.DONE} hapticType="none" onPress={onDone} fullWidth />}
      >
        <View style={styles.message}>
          <ThemedText align="center" type="heading2">
            {failed ? STRINGS.REVIEW_UNSAVED : STRINGS.REVIEW_SAVING}
          </ThemedText>
          {failed && (
            <ThemedText align="center" colorName="secondaryText">
              {STRINGS.REVIEW_UNSAVED_DETAIL}
            </ThemedText>
          )}
        </View>
      </SessionEnd>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  message: { gap: LAYOUT.SPACING.SMALL },
});
