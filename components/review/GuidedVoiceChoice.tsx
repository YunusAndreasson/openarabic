import { ReviewActionButton } from './ReviewActionButton';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { analytics } from '@/services/analytics';
import { voiceDownloadMegabytes } from '@/services/voiceModelStore';
import { useAppDispatch, useAppSelectorShallow } from '@/store/hooks';
import { setVoiceEnabled } from '@/store/settingsSlice';
import { fillTemplate } from '@/utils/fillTemplate';

/** Offer setup from the first recall, until it is taken or turned down. */
export function GuidedVoiceChoice() {
  const eligible = useAppSelectorShallow(
    state =>
      state.firstPage.guided && !state.settings.voiceEnabled && !state.settings.voiceOfferDismissed,
  );
  const colors = useColors();
  const dispatch = useAppDispatch();
  if (!eligible) return null;
  return (
    <ReviewActionButton
      label={STRINGS.VOICE_SETUP}
      sublabel={fillTemplate(STRINGS.VOICE_OPT_IN_DETAIL, { size: voiceDownloadMegabytes() })}
      color={colors.tint}
      onPress={() => {
        void analytics.track(ANALYTICS_EVENTS.VOICE_PRIMING_ACCEPTED, { source: 'review_card' });
        dispatch(setVoiceEnabled(true));
      }}
    />
  );
}
