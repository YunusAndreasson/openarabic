/**
 * Tutorial overlay base component
 * Reusable semi-transparent backdrop for all tutorials (DRY!)
 */

import { type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { TUTORIAL_ANIMATION } from '@/constants/tutorials';
import { useColors } from '@/hooks/theme/useColors';
import { LAYOUT } from '@/constants/layout';

interface TutorialOverlayProps {
  /** Whether the overlay is visible */
  visible: boolean;
  /** Callback when backdrop is pressed */
  onDismiss: () => void;
  /** Tutorial content */
  children: ReactNode;
}

/**
 * Base overlay component for tutorials
 * Provides consistent backdrop, animations, and dismissal behavior
 *
 * @example
 * ```tsx
 * <TutorialOverlay visible={isVisible} onDismiss={handleDismiss}>
 *   <TutorialCard title="..." description="...">
 *     {/* Custom tutorial content *\/}
 *   </TutorialCard>
 * </TutorialOverlay>
 * ```
 */
export function TutorialOverlay({ visible, onDismiss, children }: TutorialOverlayProps) {
  const colors = useColors();
  const { height } = useWindowDimensions();

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      statusBarTranslucent={true}
      // Android hardware back / predictive-back gesture. Without this the back
      // press is swallowed and the tutorial becomes inescapable except by the
      // backdrop tap, which is not a discoverable affordance.
      onRequestClose={onDismiss}
    >
      {/* Both Pressables are layout/touch plumbing, not controls: a Pressable
          is an accessibility element by default, which on iOS folded the whole
          tutorial into ONE VoiceOver stop — Next, Skip and "open first text"
          were unreachable. The escape gesture dismisses, like the backdrop. */}
      <Pressable
        style={[styles.container, { height }]}
        onPress={onDismiss}
        accessible={false}
        onAccessibilityEscape={onDismiss}
      >
        <Animated.View
          entering={FadeIn.duration(TUTORIAL_ANIMATION.FADE_IN_DURATION)}
          exiting={FadeOut.duration(TUTORIAL_ANIMATION.FADE_OUT_DURATION)}
          style={[styles.backdrop, { backgroundColor: colors.backdropOverlay }]}
        />
        {/* Prevent dismissal when pressing tutorial content */}
        <Pressable
          style={styles.contentContainer}
          onPress={e => e.stopPropagation()}
          accessible={false}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

TutorialOverlay.displayName = 'TutorialOverlay';

const styles = StyleSheet.create({
  // Sized to the window, not `flex: 1`: on Android a Modal's first layout stops
  // above the gesture bar, so the centred card dropped a moment after it appeared.
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: LAYOUT.Z_INDEX.POPUP,
  },
  backdrop: StyleSheet.absoluteFill,
  contentContainer: {
    width: '100%',
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    zIndex: LAYOUT.Z_INDEX.POPUP + 1,
  },
});
