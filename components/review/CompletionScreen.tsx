import { Icon } from '@/components/ui';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { NotificationPrimingCard } from '@/components/review/NotificationPrimingCard';
import { SessionEnd } from '@/components/review/SessionEnd';
import { VoicePrimingCard } from '@/components/review/VoicePrimingCard';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { checkPopEntering, TIMING_CONFIG } from '@/constants/animation';

import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import {
  useEncouragingMetrics,
  useNotificationPriming,
  useReviewCompletion,
  useVoicePriming,
} from '@/hooks/review';
import { useStudyStreak } from '@/hooks/practice';
import { useColors } from '@/hooks/theme/useColors';
import type { SessionMetrics } from '@/types/review.types';
import { successFeedback } from '@/utils/haptics';

// Layout animation builders hoisted to module level per Reanimated best practices
// Success haptic fires from the checkmark's completion callback so it lands on the
// exact frame the zoom-in settles (no estimated setTimeout offset). The pop
// itself, and why its duration goes into springify, is `checkPopEntering`.
const ENTERING_ICON = checkPopEntering().withCallback(finished => {
  'worklet';
  if (finished) {
    scheduleOnRN(successFeedback);
  }
});
// Nothing else on this screen animates in. The title, the rows and the button
// used to arrive in a staggered cascade (seven delays, up to 320ms) — motion
// performing a celebration rather than telling the learner anything. The
// checkmark keeps its pop because it carries the session's one success haptic.
//
// The priming card keeps a plain fade: its eligibility is an async read, so it
// can arrive after the rest of the screen, and a card that pops in unannounced
// reads as a layout jump.
const ENTERING_PRIMING = FadeIn.duration(TIMING_CONFIG.FAST.duration);
const EXITING_PRIMING = FadeOut.duration(TIMING_CONFIG.FAST.duration);

interface CompletionScreenProps {
  source?: 'widget';
  title?: string;
  iconSize?: number;
  sessionMetrics?: SessionMetrics;
  testID?: string;
  fromRemember?: boolean; // For dismissTo navigation
  /**
   * Leave the session. REQUIRED for the counts on the practice tab to update:
   * this button used to be a bare `<Link>`, so finishing a session navigated
   * away without flushing the last grade's write or invalidating the FSRS
   * queries — and with `refetchOnMount: false` the tab kept showing pre-session
   * numbers indefinitely. Closing mid-session invalidated correctly, so
   * completing one properly was the only path that went stale.
   */
  onContinue?: () => void;
}

export const CompletionScreen = ({
  source,
  title = STRINGS.SESSION_COMPLETE,
  iconSize = LAYOUT.REVIEW.COMPLETION.ICON_DEFAULT_SIZE,
  sessionMetrics,
  testID,
  fromRemember = false,
  onContinue,
}: CompletionScreenProps) => {
  const colors = useColors();

  // Fetch current daily study streak
  const { streak } = useStudyStreak();
  const currentDailyStreak = streak?.currentStreak ?? 0;

  // Completion side effects: analytics and the learner's local ledgers. Not
  // the query refresh — useReview's finalizeSession runs that as this screen
  // appears — and not the success haptic, which is the checkmark's below.
  useReviewCompletion(sessionMetrics, source);

  const sessionRows = useEncouragingMetrics(sessionMetrics, currentDailyStreak);

  // Primed notification ask — stands aside for the voice offer on a learner's
  // first completions, then shows once, and at most once more after a gap.
  const { showPrimingCard, resolved, accept, decline } = useNotificationPriming();
  // Speak-the-answer offer — stands on every completion until answered. Told
  // whether it actually gets the slot so it reports impressions honestly.
  const {
    showPrimingCard: showVoiceCard,
    accept: acceptVoice,
    decline: declineVoice,
  } = useVoicePriming('completion', resolved && !showPrimingCard);

  // The two share one slot, so only one may ever render, and on a collision the
  // notification ask still wins: it is capped at two impressions for the life of
  // the install, while the voice offer stands until answered and loses nothing
  // by waiting.
  //
  // Voice reaches a learner's early completions because VOICE_FIRST_SESSION_GRACE
  // in useNotificationPriming holds this ask back, not because of anything here.
  // Deciding it there is what keeps an impression from being spent on a card that
  // never rendered.
  //
  // `resolved` is load-bearing, not defensive: notification eligibility is an
  // async read, so without it `showPrimingCard` reads false on the first commits
  // and the voice card both renders and reports an impression in a slot the
  // reminders card is about to claim.
  //
  // The hook folds the `rendered` argument into the flag it returns, so
  // `showVoiceCard` is already the whole condition — nothing here re-tests
  // `showPrimingCard`, because priority encoded twice is priority that can
  // disagree with itself.
  const showAnyPriming = showPrimingCard || showVoiceCard;

  const metrics = sessionRows ?? [];

  // `onContinue` (useReview's handleClose) stops audio and navigates, as the
  // close button does. finalizeSession has already settled the writes, so there
  // is nothing left to wait on. The links only apply without a handler.
  //
  // A selection haptic: the checkmark has just given the success one.
  const action = onContinue ? (
    <ThemedButton title={STRINGS.CONTINUE} hapticType="selection" onPress={onContinue} fullWidth />
  ) : fromRemember ? (
    <Link href={ROUTE_PATHS.PRACTICE_TAB} dismissTo={true} asChild>
      <ThemedButton fullWidth title={STRINGS.CONTINUE} hapticType="selection" />
    </Link>
  ) : (
    <Link href=".." replace asChild>
      <ThemedButton fullWidth title={STRINGS.CONTINUE} hapticType="selection" />
    </Link>
  );

  return (
    <SessionEnd action={action} testID={testID}>
      {/* Success Icon - Primary visual element */}
      <Animated.View entering={ENTERING_ICON} style={styles.iconContainer}>
        <Icon color={colors.success} name="checkmark-circle" size={iconSize} />
      </Animated.View>

      <ThemedText style={styles.titleText} type="heading1">
        {title}
      </ThemedText>

      {/* What the session measured, one plain line each, in one ink. These
          used to be cards with an icon in a tinted square, each in its own hue
          (tint, info, warning, success) with a trophy and a flame, under a
          rotating paragraph of encouragement whose claims were not computed. */}
      {metrics.length > 0 && (
        <View style={styles.metricsContainer}>
          {metrics.map(metric => (
            <ThemedText key={metric.type} type="body" style={styles.metricText}>
              {metric.text}
            </ThemedText>
          ))}
        </View>
      )}

      {/* One card at most; see showVoiceCard above for which wins. */}
      {showAnyPriming && (
        <Animated.View
          entering={ENTERING_PRIMING}
          exiting={EXITING_PRIMING}
          style={styles.primingContainer}
        >
          {showVoiceCard ? (
            <VoicePrimingCard onAccept={acceptVoice} onDecline={declineVoice} />
          ) : (
            <NotificationPrimingCard onAccept={() => void accept()} onDecline={decline} />
          )}
        </Animated.View>
      )}
    </SessionEnd>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    height: LAYOUT.REVIEW.COMPLETION.ICON_DEFAULT_SIZE + LAYOUT.SPACING.LARGE,
    justifyContent: 'center',
    marginBottom: LAYOUT.SPACING.XLARGE,
  },

  titleText: {
    textAlign: 'center',
    marginBottom: LAYOUT.SPACING.XLARGE,
  },

  metricsContainer: {
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
    width: '100%',
  },

  metricText: {
    textAlign: 'center',
  },

  primingContainer: {
    width: '100%',
    marginTop: LAYOUT.SPACING.LARGE,
  },
});
