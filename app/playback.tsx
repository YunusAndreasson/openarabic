import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheetHeader } from '@/components/common';
import { ResponsiveSheetScreen } from '@/components/common/ResponsiveSheetScreen';
import { ThemedText } from '@/components/primitives/ThemedText';
import { ChoiceBar } from '@/components/ui';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { ARTICLE_PLAYBACK_RATES } from '@/constants/audio';
import { AUDIO_LANGUAGE_OPTIONS } from '@/constants/audioLanguageOptions';
import { LAYOUT, SHORT_SHEET_DETENTS } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useAudioLanguage } from '@/hooks/audio/useAudioLanguage';
import { useGlobalAudioState } from '@/hooks/audio/useGlobalAudioState';
import { analytics } from '@/services/analytics';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectArticlePlaybackRate, setArticlePlaybackRate } from '@/store/settingsSlice';
import { formatSecondsToClock } from '@/utils/dateTimeUtils';
import { fillTemplate } from '@/utils/fillTemplate';

const RATE_CHOICES = ARTICLE_PLAYBACK_RATES.map(rate => ({
  value: rate,
  label: fillTemplate(STRINGS.PLAYBACK_SPEED_VALUE, { rate }),
}));

const TIMER_OFF = 0;
const TIMER_CHOICES = [
  { value: TIMER_OFF, label: STRINGS.SLEEP_TIMER_OFF },
  ...[5, 10, 15, 30, 45, 60].map(minutes => ({
    value: minutes,
    label: String(minutes),
    accessibilityLabel: fillTemplate(STRINGS.SLEEP_TIMER_MINUTES, { minutes }),
  })),
];
const COUNTDOWN_INTERVAL = 1000;

/** Everything about how the audio plays, from the player. Each choice applies at once. */
export default function PlaybackScreen(): JSX.Element {
  const dispatch = useAppDispatch();
  const playbackRate = useAppSelector(selectArticlePlaybackRate);
  const { audioLanguage, setAudioLanguage } = useAudioLanguage();
  const { sleepTimerEndTime, sleepTimerMinutes, onSleepTimerSet, onSleepTimerCancel } =
    useGlobalAudioState();

  const handleTimerChange = (minutes: number) => {
    if (minutes === TIMER_OFF) {
      onSleepTimerCancel();
      return;
    }
    void analytics.track(ANALYTICS_EVENTS.SLEEP_TIMER_SET, { duration_minutes: minutes });
    onSleepTimerSet(minutes);
  };

  return (
    <ResponsiveSheetScreen largeTextDetents={SHORT_SHEET_DETENTS} testID="playback-sheet">
      <BottomSheetHeader title={STRINGS.PLAYBACK_OPTIONS} />
      <View style={styles.groups}>
        <Group title={STRINGS.PLAYBACK_SPEED}>
          <ChoiceBar
            accessibilityLabel={STRINGS.PLAYBACK_SPEED}
            choices={RATE_CHOICES}
            value={playbackRate}
            onChange={rate => dispatch(setArticlePlaybackRate(rate))}
          />
        </Group>
        <Group title={STRINGS.AUDIO_LANGUAGE}>
          <ChoiceBar
            accessibilityLabel={STRINGS.AUDIO_LANGUAGE}
            choices={AUDIO_LANGUAGE_OPTIONS}
            value={audioLanguage}
            onChange={setAudioLanguage}
          />
        </Group>
        <Group
          title={STRINGS.SLEEP_TIMER}
          detail={
            sleepTimerEndTime > 0 ? (
              <TimeLeft key={sleepTimerEndTime} endTime={sleepTimerEndTime} />
            ) : (
              STRINGS.SLEEP_TIMER_UNIT
            )
          }
        >
          <ChoiceBar
            accessibilityLabel={STRINGS.SLEEP_TIMER}
            choices={TIMER_CHOICES}
            value={sleepTimerMinutes}
            onChange={handleTimerChange}
          />
        </Group>
      </View>
    </ResponsiveSheetScreen>
  );
}

function Group({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <ThemedText type="body">{title}</ThemedText>
        {detail !== undefined && (
          <ThemedText colorName="textTertiary" style={styles.detail} type="caption">
            {detail}
          </ThemedText>
        )}
      </View>
      {children}
    </View>
  );
}

const secondsUntil = (endTime: number): number =>
  Math.max(0, Math.ceil((endTime - Date.now()) / 1000));

function TimeLeft({ endTime }: { endTime: number }) {
  const [seconds, setSeconds] = useState(() => secondsUntil(endTime));

  useEffect(() => {
    const interval = setInterval(() => setSeconds(secondsUntil(endTime)), COUNTDOWN_INTERVAL);
    return () => clearInterval(interval);
  }, [endTime]);

  return fillTemplate(STRINGS.SLEEP_TIMER_LEFT, { time: formatSecondsToClock(seconds) });
}

const styles = StyleSheet.create({
  groups: {
    gap: LAYOUT.SPACING.XLARGE,
    paddingBottom: LAYOUT.SPACING.SMALL,
  },
  group: {
    gap: LAYOUT.SPACING.SMALL,
  },
  heading: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detail: {
    fontVariant: ['tabular-nums'],
  },
});
