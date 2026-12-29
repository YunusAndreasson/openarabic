import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import {
  NORMAL_PLAYBACK_RATE,
  resolveArticlePlaybackRate,
  type ArticlePlaybackRate,
} from '@/constants/audio';
import { resolveArabicFont, type ArabicFontName } from '@/constants/fonts';
import { ARABIC_FONT_SIZE, clampArabicFontSize } from '@/constants/layout';
import { AudioLanguage } from '@/types/enums';
import type { ReminderTime } from '@/types/notifications.types';

// Re-exported from the font constants, which own the list `useFonts` registers
// and the resolver that narrows a persisted name back onto it.
export type { ArabicFontName };

/**
 * How much English the reader shows: a translation over every sentence, notes on the
 * words not yet learned, or nothing until it is asked for.
 */
export type ReaderEnglish = 'full' | 'notes' | 'tap';

export interface SettingsState {
  readerEnglish: ReaderEnglish;
  /** Words the reader said they know, by root. They get no notes. The learner's, not the device's. */
  toldRootIds: number[];
  reminderTime: ReminderTime;
  arabicFont: ArabicFontName;
  arabicFontSize: number;
  audioLanguagePreference: AudioLanguage;
  articlePlaybackRate: ArticlePlaybackRate;
  dailyWordLimit: number; // Number of words that can be added per day (0 = unlimited)
  hapticsEnabled: boolean; // Vibration for button presses and interactions
  voiceEnabled: boolean; // Speak the English answer in Practice.
  /** Declining the offer or turning voice off retires in-session suggestions. */
  voiceOfferDismissed: boolean;
  /** Automatically listen after the Arabic prompt once permission is granted. */
  voiceHandsFree: boolean;
  // Advanced voice-grading knobs (Account → Advanced). Defaults mirror
  // DEFAULT_RECORDING_CONFIG; surfaced so quiet-capture issues can be tuned /
  // A-B tested on-device without a rebuild.
  voiceEnergyGateEnabled: boolean; // Auto-stop recording on trailing silence
  voiceGainNormalizeEnabled: boolean; // Peak-normalize the waveform before ASR
  voiceIosRawMode: boolean; // iOS 'measurement' session mode (raw, no AGC)
  voiceDebugEnabled: boolean; // Show the in-review voice debug HUD
}

const initialState: SettingsState = {
  readerEnglish: 'full',
  toldRootIds: [],
  reminderTime: {
    hour: 19, // 7 PM default
    minute: 0,
    enabled: false,
  },
  arabicFont: 'NotoSansArabic-Regular', // Default font
  arabicFontSize: ARABIC_FONT_SIZE.DEFAULT,
  audioLanguagePreference: AudioLanguage.ENGLISH_ARABIC, // Default to English + Arabic
  articlePlaybackRate: NORMAL_PLAYBACK_RATE,
  dailyWordLimit: 10, // Default to 10 words per day for getting started
  hapticsEnabled: true, // Default to enabled for haptic feedback
  // Off until the learner says yes: turning it on downloads several hundred MB.
  voiceEnabled: false,
  voiceOfferDismissed: false,
  // How voice works once it is on. The first answer still takes a tap, which is
  // what asks for the microphone.
  voiceHandsFree: true,
  voiceEnergyGateEnabled: true,
  voiceGainNormalizeEnabled: true,
  voiceIosRawMode: false,
  voiceDebugEnabled: false,
};

/** Reading, listening and interface choices belong to this installation. */
export function deviceSettings(state: SettingsState = initialState): SettingsState {
  const {
    readerEnglish,
    arabicFont,
    arabicFontSize,
    audioLanguagePreference,
    articlePlaybackRate,
    hapticsEnabled,
    voiceEnabled,
    voiceOfferDismissed,
  } = state;
  return {
    ...initialState,
    readerEnglish,
    arabicFont,
    arabicFontSize,
    audioLanguagePreference,
    articlePlaybackRate,
    hapticsEnabled,
    // Keep the device download choice across sign-out. How to answer goes back to
    // hands-free, the default for every learner.
    voiceEnabled,
    voiceOfferDismissed,
  };
}

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    /**
     * Reminders switched on or off; the chosen time is kept. Event reducers
     * rather than a whole-object setter: every caller used to read the current
     * `reminderTime`, spread it and write it back, which is three places to
     * write back a stale copy.
     */
    remindersToggled: (state, action: PayloadAction<boolean>) => {
      state.reminderTime.enabled = action.payload;
    },
    /** A new reminder time chosen; whether reminders are on is kept. */
    reminderClockSet: (state, action: PayloadAction<Pick<ReminderTime, 'hour' | 'minute'>>) => {
      state.reminderTime.hour = action.payload.hour;
      state.reminderTime.minute = action.payload.minute;
    },
    setArabicFont: (state, action: PayloadAction<ArabicFontName>) => {
      state.arabicFont = action.payload;
    },
    setArabicFontSize: (state, action: PayloadAction<number>) => {
      state.arabicFontSize = clampArabicFontSize(action.payload);
    },
    setReaderEnglish: (state, action: PayloadAction<ReaderEnglish>) => {
      state.readerEnglish = action.payload;
    },
    wordTold: (state, action: PayloadAction<{ rootId: number; known: boolean }>) => {
      const { rootId, known } = action.payload;
      const others = state.toldRootIds.filter(id => id !== rootId);
      state.toldRootIds = known ? [...others, rootId] : others;
    },
    setAudioLanguagePreference: (state, action: PayloadAction<AudioLanguage>) => {
      state.audioLanguagePreference = action.payload;
    },
    setArticlePlaybackRate: (state, action: PayloadAction<ArticlePlaybackRate>) => {
      state.articlePlaybackRate = action.payload;
    },
    setDailyWordLimit: (state, action: PayloadAction<number>) => {
      state.dailyWordLimit = action.payload;
    },
    setHapticsEnabled: (state, action: PayloadAction<boolean>) => {
      state.hapticsEnabled = action.payload;
    },
    setVoiceEnabled: (state, action: PayloadAction<boolean>) => {
      state.voiceEnabled = action.payload;
      if (!action.payload) state.voiceOfferDismissed = true;
    },
    setVoiceOfferDismissed: (state, action: PayloadAction<boolean>) => {
      state.voiceOfferDismissed = action.payload;
    },
    setVoiceHandsFree: (state, action: PayloadAction<boolean>) => {
      state.voiceHandsFree = action.payload;
    },
    setVoiceEnergyGateEnabled: (state, action: PayloadAction<boolean>) => {
      state.voiceEnergyGateEnabled = action.payload;
    },
    setVoiceGainNormalizeEnabled: (state, action: PayloadAction<boolean>) => {
      state.voiceGainNormalizeEnabled = action.payload;
    },
    setVoiceIosRawMode: (state, action: PayloadAction<boolean>) => {
      state.voiceIosRawMode = action.payload;
    },
    setVoiceDebugEnabled: (state, action: PayloadAction<boolean>) => {
      state.voiceDebugEnabled = action.payload;
    },
  },
});

/**
 * Whether haptic feedback is on.
 *
 * Read through this rather than off `state.settings.hapticsEnabled` directly.
 * The `settings` slice has been in the redux-persist whitelist since
 * 2025-02-19, but `hapticsEnabled` was only added on 2025-11-05, and until
 * `persistConfig` gained `autoMergeLevel2` (store/persistConfig.ts) a key
 * missing from the stored slice rehydrated as `undefined`. A truthiness check
 * therefore turned haptics OFF, permanently and silently, for every install
 * that predated the flag, with the settings toggle rendering as off to match.
 * A fresh install can never reproduce it, which is why it went unnoticed.
 *
 * Rehydration now fills a missing key from `initialState`, so these reads are
 * belt and braces. They stay because they cost nothing and give the same
 * answer either way.
 *
 * The parameter is typed as a partial rather than as `SettingsState`, so the
 * `!== false` reads as the deliberate default it is rather than as a redundant
 * boolean comparison. Narrow rather than RootState so this file stays out of
 * the store's import graph; RootState satisfies it structurally.
 */
type DefaultTrueSetting =
  'hapticsEnabled' | 'voiceEnergyGateEnabled' | 'voiceGainNormalizeEnabled' | 'voiceHandsFree';

interface RehydratedSettingsState {
  settings: Partial<Pick<SettingsState, DefaultTrueSetting>>;
}

const selectDefaultTrueSetting =
  (setting: DefaultTrueSetting) =>
  (state: RehydratedSettingsState): boolean =>
    state.settings[setting] !== false;

export const selectHapticsEnabled = selectDefaultTrueSetting('hapticsEnabled');

/**
 * The saved daily new-word limit (0 = unlimited), falling back to the shipped
 * default when the persisted value is missing or malformed.
 */
export const selectDailyWordLimit = (state: { settings: { dailyWordLimit?: unknown } }): number => {
  const limit = state.settings.dailyWordLimit;
  return typeof limit === 'number' && limit >= 0 ? limit : initialState.dailyWordLimit;
};

/**
 * Same hazard as {@link selectHapticsEnabled}, and this pair was still reading raw. `VoiceGradingProvider`
 * spreads these over `DEFAULT_RECORDING_CONFIG`, so on any install whose
 * persisted `settings` predated the fields, `undefined` overwrote the shipped
 * `true`: the energy gate and gain normalization ran off, and the Advanced
 * toggles rendered off to match. Route every read through these.
 *
 * These four recording knobs are developer controls: the Advanced screen that
 * sets them exists only in development builds. A production build therefore
 * reads the shipped value whatever is persisted, so a learner who flipped one
 * while the screen was public is not stuck with it and has no way back. The
 * stored value is left alone; a development build still sees it.
 */
const selectEnergyGateAsStored = selectDefaultTrueSetting('voiceEnergyGateEnabled');
const selectGainNormalizeAsStored = selectDefaultTrueSetting('voiceGainNormalizeEnabled');

export const selectVoiceEnergyGateEnabled = (state: RehydratedSettingsState): boolean =>
  __DEV__ ? selectEnergyGateAsStored(state) : initialState.voiceEnergyGateEnabled;

export const selectVoiceGainNormalizeEnabled = (state: RehydratedSettingsState): boolean =>
  __DEV__ ? selectGainNormalizeAsStored(state) : initialState.voiceGainNormalizeEnabled;

interface DeveloperVoiceSettingsState {
  settings: Partial<Pick<SettingsState, 'voiceIosRawMode' | 'voiceDebugEnabled'>>;
}

/** iOS 'measurement' capture mode. Off (the shipped value) outside development. */
export const selectVoiceIosRawMode = (state: DeveloperVoiceSettingsState): boolean =>
  __DEV__ ? state.settings.voiceIosRawMode === true : initialState.voiceIosRawMode;

/** The in-review voice debug HUD. Off (the shipped value) outside development. */
export const selectVoiceDebugEnabled = (state: DeveloperVoiceSettingsState): boolean =>
  __DEV__ ? state.settings.voiceDebugEnabled === true : initialState.voiceDebugEnabled;

export const selectVoiceHandsFree = selectDefaultTrueSetting('voiceHandsFree');

/**
 * The reading settings, normalised once instead of at every reader.
 *
 * `resolveArabicFont` and `clampArabicFontSize` were each called at four sites,
 * every one with its own comment re-explaining the rehydration hazard; the audio
 * language was normalised at two and read raw at four more. A persisted value
 * from an older build (a font this build no longer ships, a size outside the
 * slider's range, an unknown language) is narrowed here, so no reader can see it.
 */
export const selectArabicFont = (state: { settings: { arabicFont?: unknown } }): ArabicFontName =>
  resolveArabicFont(state.settings.arabicFont);

export const selectArabicFontSize = (state: {
  settings: { arabicFontSize?: number | null };
}): number => clampArabicFontSize(state.settings.arabicFontSize);

export const selectReaderEnglish = (state: {
  settings?: { readerEnglish?: unknown };
}): ReaderEnglish => {
  const readerEnglish = state.settings?.readerEnglish;
  return readerEnglish === 'notes' || readerEnglish === 'tap' ? readerEnglish : 'full';
};

const NO_ROOTS: readonly number[] = [];

export const selectToldRootIds = (state: {
  settings?: { toldRootIds?: readonly number[] };
}): readonly number[] => state.settings?.toldRootIds ?? NO_ROOTS;

export const selectArticlePlaybackRate = (state: { settings: { articlePlaybackRate?: unknown } }) =>
  resolveArticlePlaybackRate(state.settings.articlePlaybackRate);

/** Arabic-only, or bilingual for anything else — the same rule the account row displays. */
export const selectAudioLanguage = (state: {
  settings: { audioLanguagePreference?: unknown };
}): AudioLanguage =>
  state.settings.audioLanguagePreference === AudioLanguage.ARABIC_ONLY
    ? AudioLanguage.ARABIC_ONLY
    : AudioLanguage.ENGLISH_ARABIC;

/**
 * Whether voice answers are on.
 *
 * Read raw at seven sites before this, where a key missing from an older store
 * read `undefined` — off. `=== true` keeps exactly that behaviour; the
 * versioned persist migration is what decides the value for those installs.
 */
export const selectVoiceEnabled = (state: { settings: { voiceEnabled?: boolean } }): boolean =>
  state.settings.voiceEnabled === true;

export const {
  remindersToggled,
  reminderClockSet,
  setArabicFont,
  setArabicFontSize,
  setReaderEnglish,
  wordTold,
  setAudioLanguagePreference,
  setArticlePlaybackRate,
  setDailyWordLimit,
  setHapticsEnabled,
  setVoiceEnabled,
  setVoiceOfferDismissed,
  setVoiceHandsFree,
  setVoiceEnergyGateEnabled,
  setVoiceGainNormalizeEnabled,
  setVoiceIosRawMode,
  setVoiceDebugEnabled,
} = settingsSlice.actions;
export default settingsSlice.reducer;
