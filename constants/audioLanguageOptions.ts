/** The audio languages offered in the player. */

import { STRINGS } from '@/constants/strings';
import { AudioLanguage } from '@/types/enums';

export const AUDIO_LANGUAGE_OPTIONS = [
  { value: AudioLanguage.ARABIC_ONLY, label: STRINGS.AUDIO_LANGUAGE_ARABIC },
  { value: AudioLanguage.ENGLISH_ARABIC, label: STRINGS.BILINGUAL_LABEL },
] as const;
