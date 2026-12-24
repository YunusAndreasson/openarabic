/** The ways to answer offered by "Voice answers". */

import { STRINGS } from '@/constants/strings';

export type VoiceAnswerMode = 'off' | 'tap' | 'handsFree';

export const VOICE_ANSWER_OPTIONS: readonly { id: VoiceAnswerMode; title: string }[] = [
  { id: 'off', title: STRINGS.VOICE_ANSWERS_OFF },
  { id: 'tap', title: STRINGS.VOICE_ANSWERS_TAP },
  { id: 'handsFree', title: STRINGS.VOICE_ANSWERS_HANDS_FREE },
];
