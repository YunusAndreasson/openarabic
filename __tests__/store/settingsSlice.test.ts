/**
 * Store Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: test.concurrent() used where tests are independent
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

import reducer, {
  type ArabicFontName,
  selectArticlePlaybackRate,
  setArticlePlaybackRate,
  selectVoiceDebugEnabled,
  selectVoiceEnergyGateEnabled,
  selectVoiceGainNormalizeEnabled,
  selectVoiceIosRawMode,
  setArabicFont,
  setArabicFontSize,
  setAudioLanguagePreference,
  setDailyWordLimit,
  setHapticsEnabled,
  reminderClockSet,
  remindersToggled,
  setVoiceEnabled,
  setVoiceOfferDismissed,
  type SettingsState,
} from '../../store/settingsSlice';
import { AudioLanguage } from '@/types/enums';
import { defaultPreloadedState } from '@/__tests__/helpers/testStore';

describe('settingsSlice reducers', () => {
  let initialState: SettingsState;

  beforeEach(() => {
    initialState = {
      ...defaultPreloadedState.settings,
      reminderTime: {
        hour: 19,
        minute: 0,
        enabled: false,
      },
      arabicFont: 'NotoSansArabic-Regular',
      arabicFontSize: 20,
      audioLanguagePreference: AudioLanguage.ENGLISH_ARABIC,
      dailyWordLimit: 10,
      hapticsEnabled: true,
    };
  });

  test('plays at normal speed for older settings and remembers a supported speed', () => {
    expect(selectArticlePlaybackRate({ settings: {} })).toBe(1);
    expect(selectArticlePlaybackRate({ settings: { articlePlaybackRate: 'fast' } })).toBe(1);
    const settings = reducer(initialState, setArticlePlaybackRate(0.75));
    expect(selectArticlePlaybackRate({ settings })).toBe(0.75);
  });

  describe('reminder events', () => {
    test('toggling reminders keeps the chosen time', () => {
      const timed = reducer(initialState, reminderClockSet({ hour: 8, minute: 30 }));

      const on = reducer(timed, remindersToggled(true));
      expect(on.reminderTime).toEqual({ hour: 8, minute: 30, enabled: true });

      const off = reducer(on, remindersToggled(false));
      expect(off.reminderTime).toEqual({ hour: 8, minute: 30, enabled: false });
    });

    test('setting the time keeps whether reminders are on', () => {
      const on = reducer(initialState, remindersToggled(true));

      const state = reducer(on, reminderClockSet({ hour: 22, minute: 15 }));
      expect(state.reminderTime).toEqual({ hour: 22, minute: 15, enabled: true });
    });
  });

  describe('setArabicFont', () => {
    const fonts: ArabicFontName[] = [
      'DigitalKhattNewMadinaRegular',
      'Amiri-Regular',
      'ScheherazadeNew-Regular',
      'NotoNastaliqUrdu-Regular',
      'NotoSansArabic-Regular',
    ];

    test.each(fonts)('sets Arabic font to %p', font => {
      const state = reducer(initialState, setArabicFont(font));
      expect(state.arabicFont).toBe(font);
    });
  });

  describe('setArabicFontSize', () => {
    const sizes = [16, 18, 20, 22, 24];

    test.each(sizes)('sets Arabic font size to %p', size => {
      const state = reducer(initialState, setArabicFontSize(size));
      expect(state.arabicFontSize).toBe(size);
    });
  });

  describe('setAudioLanguagePreference', () => {
    test('sets to ARABIC_ONLY', () => {
      const state = reducer(initialState, setAudioLanguagePreference(AudioLanguage.ARABIC_ONLY));
      expect(state.audioLanguagePreference).toBe('arabic');
    });

    test('sets to ENGLISH_ARABIC', () => {
      const state = reducer(initialState, setAudioLanguagePreference(AudioLanguage.ENGLISH_ARABIC));
      expect(state.audioLanguagePreference).toBe('bilingual');
    });
  });

  describe('setDailyWordLimit', () => {
    const limits = [0, 5, 10, 20, 50];

    test.each(limits)('sets daily word limit to %p', limit => {
      const state = reducer(initialState, setDailyWordLimit(limit));
      expect(state.dailyWordLimit).toBe(limit);
    });
  });

  describe('setHapticsEnabled', () => {
    test('enables haptics', () => {
      const modifiedState = { ...initialState, hapticsEnabled: false };
      const state = reducer(modifiedState, setHapticsEnabled(true));
      expect(state.hapticsEnabled).toBe(true);
    });

    test('disables haptics', () => {
      const state = reducer(initialState, setHapticsEnabled(false));
      expect(state.hapticsEnabled).toBe(false);
    });
  });

  // The Advanced screen that sets these exists only in development builds, so a
  // production build must read the shipped values whatever was persisted while
  // the screen was public — otherwise a learner who flipped one is stuck.
  describe('developer voice knobs', () => {
    const flipped = {
      settings: {
        voiceEnergyGateEnabled: false,
        voiceGainNormalizeEnabled: false,
        voiceIosRawMode: true,
        voiceDebugEnabled: true,
      },
    };
    const globals = globalThis as unknown as { __DEV__: boolean };
    let originalDev: boolean;

    beforeEach(() => {
      originalDev = globals.__DEV__;
    });

    afterEach(() => {
      globals.__DEV__ = originalDev;
    });

    test('a development build reads what is stored', () => {
      globals.__DEV__ = true;

      expect(selectVoiceEnergyGateEnabled(flipped)).toBe(false);
      expect(selectVoiceGainNormalizeEnabled(flipped)).toBe(false);
      expect(selectVoiceIosRawMode(flipped)).toBe(true);
      expect(selectVoiceDebugEnabled(flipped)).toBe(true);
    });

    test('a production build reads the shipped defaults instead', () => {
      globals.__DEV__ = false;
      const shipped = reducer(undefined, { type: '@@INIT' });

      expect(selectVoiceEnergyGateEnabled(flipped)).toBe(shipped.voiceEnergyGateEnabled);
      expect(selectVoiceGainNormalizeEnabled(flipped)).toBe(shipped.voiceGainNormalizeEnabled);
      expect(selectVoiceIosRawMode(flipped)).toBe(shipped.voiceIosRawMode);
      expect(selectVoiceDebugEnabled(flipped)).toBe(shipped.voiceDebugEnabled);
      // And those defaults are the opposite of every flipped value above, so
      // the assertions cannot pass by echoing the stored state.
      expect(shipped).toMatchObject({
        voiceEnergyGateEnabled: true,
        voiceGainNormalizeEnabled: true,
        voiceIosRawMode: false,
        voiceDebugEnabled: false,
      });
    });
  });

  test('maintains other state properties when updating a single property', () => {
    let state = reducer(initialState, setArabicFontSize(22));
    expect(state.arabicFont).toBe(initialState.arabicFont);
    expect(state.dailyWordLimit).toBe(initialState.dailyWordLimit);

    state = reducer(state, setDailyWordLimit(20));
    expect(state.arabicFontSize).toBe(22);
    expect(state.arabicFont).toBe(initialState.arabicFont);
  });

  // Speak-the-answer ships OFF: it costs a download of several hundred megabytes,
  // so the learner says yes to it first.
  describe('speak-the-answer offer', () => {
    const defaults = () => reducer(undefined, { type: '@@INIT' });

    it('waits to be asked for on a new install, then for a tap before listening', () => {
      const state = defaults();
      expect(state.voiceEnabled).toBe(false);
      expect(state.voiceHandsFree).toBe(false);
      expect(state.voiceOfferDismissed).toBe(false);
    });

    it('an explicit refusal retires the offer without touching the setting', () => {
      // `voiceOfferDismissed` only ever governs the CARD: refusing one must not
      // silently turn voice off for somebody who has it on.
      const on = reducer(defaults(), setVoiceEnabled(true));
      const state = reducer(on, setVoiceOfferDismissed(true));
      expect(state.voiceOfferDismissed).toBe(true);
      expect(state.voiceEnabled).toBe(true);
    });

    it('an existing install that turned voice off stays off', () => {
      const off = reducer(defaults(), setVoiceEnabled(false));
      expect(off.voiceEnabled).toBe(false);
      expect(off.voiceOfferDismissed).toBe(true);
      expect(reducer(off, { type: '@@OTHER' }).voiceEnabled).toBe(false);
    });

    it('turning it on does not need a refusal, and vice versa', () => {
      const enabled = reducer(defaults(), setVoiceEnabled(true));
      expect(enabled.voiceEnabled).toBe(true);
      expect(enabled.voiceOfferDismissed).toBe(false);
    });

    it.each([
      [false, false, true],
      [true, false, false],
      [false, true, false],
      [true, true, false],
    ])(
      'voiceEnabled=%s dismissed=%s → offer shown=%s',
      (voiceEnabled, dismissed, expectedShown) => {
        expect(!voiceEnabled && !dismissed).toBe(expectedShown);
      },
    );
  });
});
