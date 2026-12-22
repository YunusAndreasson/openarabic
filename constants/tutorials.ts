import { STORAGE_KEYS } from '@/constants/storageKeys';

/** The things the app does for a new learner once, and then not again. */
export const TutorialId = {
  /** Explore opened a first text for them. */
  WELCOME_INTRO: 'welcomeIntro',
  /** The reader opened a word's meaning for them. */
  WORD_TAP: 'wordTap',
} as const;

export type TutorialId = (typeof TutorialId)[keyof typeof TutorialId];

/** Where each one records that it has happened. */
export const TUTORIAL_STORAGE_KEYS: Record<TutorialId, string> = {
  [TutorialId.WELCOME_INTRO]: STORAGE_KEYS.TUTORIAL_WELCOME_INTRO,
  [TutorialId.WORD_TAP]: STORAGE_KEYS.TUTORIAL_WORD_TAP,
};
