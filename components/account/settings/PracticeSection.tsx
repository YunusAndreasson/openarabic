import { router } from 'expo-router';

import {
  ReminderTimeCard,
  SettingsCard,
  SettingsMenuCard,
  SettingsSection,
} from '@/components/account';
import { useVoiceGrading } from '@/components/providers';
import { DAILY_WORD_LIMIT_OPTIONS } from '@/constants/dailyWordLimitOptions';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { VOICE_ANSWER_OPTIONS } from '@/constants/voiceAnswerOptions';
import { useDailyWordLimitSummary, useReminderSettings } from '@/hooks/account';
import { useVoiceAnswers } from '@/hooks/voice/useVoiceAnswers';
import { useVoiceModel } from '@/hooks/voice/useVoiceModel';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import { selectDailyWordLimit, setDailyWordLimit } from '@/store/settingsSlice';
import { fillTemplate } from '@/utils/fillTemplate';
import { voiceReadiness, type VoiceReadiness } from '@/utils/voiceReadiness';

/** What stands between the learner and speaking, if anything does. */
function voiceStatus(readiness: VoiceReadiness): string | undefined {
  switch (readiness.kind) {
    case 'waiting-wifi':
      return STRINGS.SPEAK_ANSWER_WAITING_WIFI_SUBTITLE;
    case 'failed':
      return readiness.reason === 'disk-space'
        ? STRINGS.SPEAK_ANSWER_NO_SPACE_SUBTITLE
        : STRINGS.SPEAK_ANSWER_ERROR_SUBTITLE;
    case 'preparing':
      return fillTemplate(STRINGS.SPEAK_ANSWER_DOWNLOADING_SUBTITLE, {
        pct: Math.round(readiness.progress * 100),
      });
    default:
      // Off, ready, or not started: the value at the row's end says it all.
      return undefined;
  }
}

/** How many new words, how to answer them, and when to be reminded. */
export const PracticeSection = () => {
  const dispatch = useAppDispatch();
  const voice = useVoiceGrading();
  const model = useVoiceModel();
  const { mode, setMode } = useVoiceAnswers();
  const dailyWordLimit = useAppSelectorShallow(selectDailyWordLimit);
  const dailyLimitSummary = useDailyWordLimitSummary();
  const { reminderTime, remindersOn, remindersBlocked, handleReminderToggle, handleTimeSet } =
    useReminderSettings();

  const readiness = voiceReadiness({
    voiceEnabled: mode !== 'off',
    micDenied: false,
    model,
    engine: { isReady: voice.isReady, isWarming: voice.isWarming, error: null },
  });

  return (
    <SettingsSection title={STRINGS.PRACTICE_SECTION}>
      <SettingsMenuCard
        icon="book-outline"
        label={STRINGS.DAILY_WORD_LIMIT}
        subtitle={dailyLimitSummary ?? undefined}
        options={DAILY_WORD_LIMIT_OPTIONS}
        value={dailyWordLimit}
        onSelect={limit => dispatch(setDailyWordLimit(limit))}
      />
      <SettingsMenuCard
        icon="mic-outline"
        label={STRINGS.VOICE_ANSWERS}
        subtitle={voiceStatus(readiness)}
        options={VOICE_ANSWER_OPTIONS}
        value={mode}
        onSelect={next => void setMode(next)}
      />
      {/* Development builds only: the recording knobs behind it are for testing
          capture on a device, and production reads their shipped values. */}
      {__DEV__ && mode !== 'off' && (
        <SettingsCard
          icon="construct-outline"
          label={STRINGS.ADVANCED_VOICE_GRADING}
          rightType="chevron"
          onPress={() => router.push(ROUTE_PATHS.ACCOUNT_ADVANCED)}
        />
      )}
      <SettingsCard
        icon="notifications-outline"
        label={STRINGS.STUDY_REMINDERS}
        subtitle={remindersBlocked ? STRINGS.REMINDERS_BLOCKED : undefined}
        rightType="toggle"
        toggleValue={remindersOn}
        onToggleChange={enabled => void handleReminderToggle(enabled)}
      />
      {remindersOn && (
        <ReminderTimeCard
          hour={reminderTime.hour}
          minute={reminderTime.minute}
          onTimeSet={handleTimeSet}
        />
      )}
    </SettingsSection>
  );
};

PracticeSection.displayName = 'PracticeSection';
