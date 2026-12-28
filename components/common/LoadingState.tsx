import { StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { Spinner } from '@/components/ui/Spinner';
import { TIMING_CONFIG } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';

const APPEAR_DELAY_MS = 150;
const ENTERING = FadeIn.delay(APPEAR_DELAY_MS).duration(TIMING_CONFIG.FAST.duration);

interface LoadingStateProps {
  /** Optional message displayed below the loader */
  message?: string;
  /** Loader diameter in pixels. Defaults to 28. */
  size?: number;
}

/**
 * The page-level diameter. Inline waits size a `Spinner` to the text they sit by.
 */
export const LOADING_STATE_LOADER_SIZE = LAYOUT.LOADING_STATE.SIZE;

/**
 * Generic loading state mirroring EmptyState / ErrorState — a flex-filled,
 * centered container with a Spinner and an optional message below.
 *
 * It fades in after a beat, so a load that finishes at once never flashes a
 * spinner on its way to the content.
 */
export function LoadingState({ message, size = LOADING_STATE_LOADER_SIZE }: LoadingStateProps) {
  return (
    <Animated.View entering={ENTERING} style={styles.container}>
      {/*
        The loader announces itself ONLY when nothing else on screen does. With a
        message beside it, a screen reader would stop on the circle for
        "Loading…" and then again on the more specific text below — the exact
        double-announcement Spinner's `accessibilityLabel={null}` escape
        hatch exists for, and this is the one call site that always has
        descriptive text when it has any.
      */}
      <Spinner size={size} accessibilityLabel={message ? null : undefined} />
      {message ? (
        <ThemedText align="center" type="summary" style={styles.message}>
          {message}
        </ThemedText>
      ) : null}
    </Animated.View>
  );
}

LoadingState.displayName = 'LoadingState';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  message: {
    marginTop: LAYOUT.LOADING_STATE.MESSAGE_GAP,
  },
});
