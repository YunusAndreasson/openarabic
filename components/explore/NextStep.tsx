import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { BaseCard } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { DisclosureChevron, GlyphButton, Icon } from '@/components/ui';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { checkPopEntering, fadeInStyle, TIMING_CONFIG } from '@/constants/animation';
import { LAYOUT } from '@/constants/layout';
import { ONBOARDING_CONFIG, OnboardingStep } from '@/constants/onboarding';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import type { OnboardingChecklistState } from '@/hooks/onboarding/useOnboardingChecklist';
import { useOpenStarterArticle } from '@/hooks/onboarding/useOpenStarterArticle';
import { useColors } from '@/hooks/theme/useColors';
import { analytics } from '@/services/analytics';
import type { Article } from '@/types/articles.types';

const CHECK_ICON_SIZE = 22;

// It arrives a moment after the page it sits on, so it fades in rather than
// popping. Module-level: no allocation per render.
const MOUNT_FADE_IN_STYLE = fadeInStyle(TIMING_CONFIG.SLOW.duration, 'forwards', 'ease');

// The same pop as CompletionScreen's check.
const ENTERING_CHECK = checkPopEntering();

interface NextStepProps {
  articlesData: Article[];
  /** Owned by the Explore screen so eligibility is evaluated exactly once */
  checklist: OnboardingChecklistState;
}

/**
 * The next thing a new learner has not tried: read a text, save a word, listen,
 * practise. One at a time, under the photographs. Tapping it goes where that
 * happens. When all four are done it ticks, pauses, folds away and never comes
 * back; the close glyph puts it away for good before then.
 */
export const NextStep = ({ articlesData, checklist }: NextStepProps) => {
  const router = useRouter();
  const colors = useColors();
  const { isChecklistVisible, items, doneCount, allDone, finalizeCompletion, dismiss, trackShown } =
    checklist;

  useEffect(() => {
    if (isChecklistVisible) trackShown(doneCount);
  }, [isChecklistVisible, doneCount, trackShown]);

  const openStarterArticle = useOpenStarterArticle(articlesData, 'checklist');

  // Fold away: measured height and opacity to nothing, then record it as finished.
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const collapseProgress = useSharedValue(0);
  const hasStartedCollapseRef = useRef(false);

  useEffect(() => {
    // "Show tutorials again" reopens a card that already collapsed while this
    // stayed mounted; without this it came back at zero height.
    if (!allDone) {
      hasStartedCollapseRef.current = false;
      collapseProgress.set(0);
      return;
    }
    if (!isChecklistVisible || hasStartedCollapseRef.current) return;
    hasStartedCollapseRef.current = true;

    const timeout = setTimeout(() => {
      collapseProgress.set(
        withTiming(1, { duration: ONBOARDING_CONFIG.CHECKLIST_COLLAPSE_DURATION_MS }, finished => {
          if (finished) scheduleOnRN(finalizeCompletion);
        }),
      );
    }, ONBOARDING_CONFIG.CHECKLIST_COLLAPSE_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [allDone, isChecklistVisible, collapseProgress, finalizeCompletion]);

  const animatedStyle = useAnimatedStyle(() => {
    const collapsed = collapseProgress.get();
    if (collapsed === 0 || measuredHeight === 0) return { opacity: 1 - collapsed };
    return {
      opacity: 1 - collapsed,
      height: measuredHeight * (1 - collapsed),
      overflow: 'hidden' as const,
    };
  });

  // The last one stays up with its tick once there is nothing left to do.
  const next = items.find(item => !item.done) ?? items.at(-1);
  if (!isChecklistVisible || !next) return null;

  const handlePress = () => {
    void analytics.track(ANALYTICS_EVENTS.ONBOARDING_CHECKLIST_ITEM_TAPPED, { item: next.step });

    // Practice is the one step that doesn't happen inside a text. The tab rather
    // than a session: a new learner has probably never opened it, and the point
    // is to show them their saved words are waiting there.
    if (next.step === OnboardingStep.PRACTICE_WORD) {
      router.navigate(ROUTE_PATHS.PRACTICE_TAB);
      return;
    }
    openStarterArticle();
  };

  return (
    <Animated.View style={[MOUNT_FADE_IN_STYLE, animatedStyle]}>
      <View
        style={styles.section}
        onLayout={event => setMeasuredHeight(event.nativeEvent.layout.height)}
      >
        <BaseCard
          accessibilityLabel={next.label}
          contentStyle={styles.row}
          onPress={next.done ? undefined : handlePress}
        >
          {next.done && (
            <Animated.View entering={ENTERING_CHECK}>
              <Icon name="checkmark-circle" size={CHECK_ICON_SIZE} color={colors.success} />
            </Animated.View>
          )}
          <ThemedText style={styles.label}>{next.label}</ThemedText>
          {!next.done && <DisclosureChevron />}
        </BaseCard>
        {!next.done && (
          // Beside the row's own target rather than inside it: one button in
          // another is one button to a screen reader.
          <GlyphButton
            accessibilityLabel={STRINGS.CHECKLIST_DISMISS_A11Y}
            icon="close"
            style={styles.dismiss}
            onPress={dismiss}
          />
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.SECTION,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
    minHeight: LAYOUT.SPACING.XXXLARGE + LAYOUT.SPACING.SMALL,
    paddingLeft: LAYOUT.CARD.PADDING.COMFORTABLE,
    // Clear of the close glyph.
    paddingRight: LAYOUT.SPACING.XXXLARGE,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },
  // The chevron follows the words: the far end of the row is the close glyph's.
  label: { flexShrink: 1 },
  dismiss: {
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    right: LAYOUT.SCREEN_HORIZONTAL_PADDING + LAYOUT.SPACING.LARGE,
    top: LAYOUT.SPACING.SECTION,
  },
});
