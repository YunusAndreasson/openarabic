import { useRouter } from 'expo-router';
import type { JSX } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheetHeader, OptionCard } from '@/components/common';
import { ResponsiveSheetScreen } from '@/components/common/ResponsiveSheetScreen';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useGlobalAudioState } from '@/hooks/audio/useGlobalAudioState';
import { analytics } from '@/services/analytics';
import { formatSecondsToClock } from '@/utils/dateTimeUtils';

const TIMER_OPTIONS = [5, 10, 15, 30, 45, 60] as const;
const DEFAULT_SELECTED_MINUTES = 15;
/** Six options and a button: half the screen holds them, and the rest scrolls or drags up. */
const LARGE_TEXT_DETENTS = [0.5, 1];
const COUNTDOWN_INTERVAL = 1000;

function getRemainingSeconds(endTime: number): number {
  return Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
}

export default function SleepTimerScreen(): JSX.Element {
  const router = useRouter();
  const { isTimerActive, sleepTimerEndTime, onSleepTimerSet, onSleepTimerCancel } =
    useGlobalAudioState();

  const [selectedMinutes, setSelectedMinutes] = useState<number>(DEFAULT_SELECTED_MINUTES);
  // Either decision closes the sheet. It keeps showing what was decided on while
  // it leaves: the sheet fits its contents, and swapping them would resize it.
  const [decidedView, setDecidedView] = useState<'options' | 'countdown'>();
  const showsCountdown = decidedView ? decidedView === 'countdown' : isTimerActive;
  const [displaySeconds, setDisplaySeconds] = useState(() =>
    getRemainingSeconds(sleepTimerEndTime),
  );

  useEffect(() => {
    // Turning the timer off zeroes its end time: hold the last count on the way out.
    if (decidedView) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplaySeconds(getRemainingSeconds(sleepTimerEndTime));

    if (!isTimerActive || !sleepTimerEndTime) {
      return;
    }

    const interval = setInterval(() => {
      setDisplaySeconds(getRemainingSeconds(sleepTimerEndTime));
    }, COUNTDOWN_INTERVAL);

    return () => clearInterval(interval);
  }, [decidedView, isTimerActive, sleepTimerEndTime]);

  // One haptic per decision, and the button that takes the decision already
  // gives it: neither handler adds a second one on top.
  const handleSetTimer = useCallback(() => {
    void analytics.track(ANALYTICS_EVENTS.SLEEP_TIMER_SET, {
      duration_minutes: selectedMinutes,
    });
    setDecidedView('options');
    onSleepTimerSet(selectedMinutes);
    router.back();
  }, [onSleepTimerSet, router, selectedMinutes]);

  const handleCancelTimer = useCallback(() => {
    setDecidedView('countdown');
    onSleepTimerCancel();
    router.back();
  }, [onSleepTimerCancel, router]);

  const handleOptionSelect = useCallback(
    (minutes: number) => () => setSelectedMinutes(minutes),
    [],
  );

  return (
    <ResponsiveSheetScreen largeTextDetents={LARGE_TEXT_DETENTS} testID="sleep-timer-sheet">
      <BottomSheetHeader title={STRINGS.SLEEP_TIMER} />

      {!showsCountdown ? (
        <>
          {/* A choice, drawn as one: radio cards with the shared selected
              state. They used to be buttons, and the chosen one a FILLED
              button, so the sheet showed two primary actions — the duration
              and "Set timer" — of which only one acts. */}
          <View accessibilityRole="radiogroup" style={styles.optionsGrid}>
            {TIMER_OPTIONS.map(minutes => {
              const label = STRINGS.SLEEP_TIMER_MINUTES.replace('{minutes}', String(minutes));
              return (
                <View key={minutes} style={styles.optionContainer}>
                  <OptionCard
                    accessibilityLabel={label}
                    selected={selectedMinutes === minutes}
                    onPress={handleOptionSelect(minutes)}
                  >
                    <ThemedText type="body">{label}</ThemedText>
                  </OptionCard>
                </View>
              );
            })}
          </View>

          <View style={styles.buttonContainer}>
            <ThemedButton fullWidth title={STRINGS.SET_TIMER} onPress={handleSetTimer} />
          </View>
        </>
      ) : (
        <View style={styles.activeTimerContainer}>
          <View style={styles.timeDisplay}>
            <ThemedText colorName="live" style={styles.timeText} type="heading1">
              {formatSecondsToClock(displaySeconds)}
            </ThemedText>
          </View>
          <View style={styles.buttonContainer}>
            <ThemedButton
              fullWidth
              title={STRINGS.TURN_OFF_TIMER}
              variant="tonal"
              onPress={handleCancelTimer}
            />
          </View>
        </View>
      )}
    </ResponsiveSheetScreen>
  );
}

const styles = StyleSheet.create({
  // Pulled out by the gutter its cells carry, so the outer edges meet the button.
  optionsGrid: {
    marginHorizontal: -LAYOUT.SPACING.TINY,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: LAYOUT.SPACING.XLARGE,
  },
  optionContainer: {
    width: '50%',
    paddingHorizontal: LAYOUT.SPACING.TINY,
    paddingVertical: LAYOUT.SPACING.TINY,
  },
  activeTimerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  timeDisplay: {
    marginBottom: LAYOUT.SPACING.MEDIUM,
  },
  timeText: {
    fontVariant: ['tabular-nums'],
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.XXLARGE * 1.5,
  },
  buttonContainer: {
    width: '100%',
  },
});
