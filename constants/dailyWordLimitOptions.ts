/** The tiers offered by "New words per day". */

import { STRINGS } from '@/constants/strings';

/** The value the slice stores for "no daily limit". */
const DAILY_WORD_LIMIT_UNLIMITED = 0;

export const DAILY_WORD_LIMIT_OPTIONS = [
  { id: 10, title: STRINGS.DAILY_LIMIT_LOW },
  { id: 20, title: STRINGS.DAILY_LIMIT_MEDIUM },
  { id: 30, title: STRINGS.DAILY_LIMIT_HIGH },
  { id: DAILY_WORD_LIMIT_UNLIMITED, title: STRINGS.DAILY_LIMIT_UNLIMITED },
];
