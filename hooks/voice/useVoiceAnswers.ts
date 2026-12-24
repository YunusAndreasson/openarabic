import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import type { VoiceAnswerMode } from '@/constants/voiceAnswerOptions';
import { analytics } from '@/services/analytics';
import { probeVoiceModel, voiceDownloadMegabytes } from '@/services/voiceModelStore';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectVoiceEnabled,
  selectVoiceHandsFree,
  setVoiceEnabled,
  setVoiceHandsFree,
} from '@/store/settingsSlice';
import { fillTemplate } from '@/utils/fillTemplate';
import { showAlert } from '@/utils/showAlert';

/** The size, the connection and where the voice goes, before anything downloads. */
function confirmDownload(onAccept: () => void): void {
  showAlert(
    STRINGS.VOICE_DOWNLOAD_TITLE,
    fillTemplate(STRINGS.VOICE_PRIMING_BODY, { size: voiceDownloadMegabytes() }),
    [
      { text: STRINGS.CANCEL, style: 'cancel' },
      { text: STRINGS.VOICE_DOWNLOAD_ACCEPT, onPress: onAccept },
    ],
    { cancelable: true },
  );
}

/**
 * Spoken answers as one choice: off, tap to speak, or hands-free.
 *
 * Stored as two flags, because the rest of the app asks two questions: is voice
 * on, and does the microphone open by itself.
 */
export function useVoiceAnswers(): {
  mode: VoiceAnswerMode;
  setMode: (mode: VoiceAnswerMode) => Promise<void>;
} {
  const dispatch = useAppDispatch();
  const voiceEnabled = useAppSelector(selectVoiceEnabled);
  const handsFree = useAppSelector(selectVoiceHandsFree);

  const setEnabled = (enabled: boolean) => {
    dispatch(setVoiceEnabled(enabled));
    void analytics.track(ANALYTICS_EVENTS.VOICE_PREFERENCE_CHANGED, {
      source: 'settings',
      enabled,
    });
  };

  const setMode = async (mode: VoiceAnswerMode) => {
    if (mode === 'off') {
      setEnabled(false);
      return;
    }
    const turnOn = () => {
      dispatch(setVoiceHandsFree(mode === 'handsFree'));
      if (!voiceEnabled) setEnabled(true);
    };
    if (voiceEnabled) {
      turnOn();
      return;
    }
    // With voice off nothing has looked at the disk yet.
    const { state } = await probeVoiceModel();
    if (state === 'ready') turnOn();
    else confirmDownload(turnOn);
  };

  return { mode: !voiceEnabled ? 'off' : handsFree ? 'handsFree' : 'tap', setMode };
}
