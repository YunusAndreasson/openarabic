import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import { SYSTEM_THEME, Theme, type ThemeChoice } from '@/constants/colors';

export interface ThemeState {
  theme: Theme | null;
  /**
   * Paint Light or Dark with the phone instead of `theme`. Its own field, not a
   * value of `theme`: an older bundle reads `theme` straight into the palette
   * map, so a rollback must never find a name there it does not know.
   */
  followsSystem?: boolean;
}

const initialState: ThemeState = {
  // What to paint in once the learner stops following the phone without saying
  // which theme; until then a new install takes Light or Dark from the phone.
  theme: Theme.Dark,
  followsSystem: true,
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<ThemeChoice>) => {
      state.followsSystem = action.payload === SYSTEM_THEME;
      if (action.payload !== SYSTEM_THEME) state.theme = action.payload;
    },
  },
});

/**
 * The stored theme: what to paint in, unless the choice is "System". The state type allows `null` (redux-persist can hand
 * one back from an old store), and that reads as the shipped default — the one
 * fallback rule, instead of a different one at each reader.
 */
export const selectTheme = (state: { theme: ThemeState }): Theme => state.theme.theme ?? Theme.Dark;

/** What the learner picked, "System" included. */
export const selectThemeChoice = (state: { theme: ThemeState }): ThemeChoice =>
  state.theme.followsSystem ? SYSTEM_THEME : selectTheme(state);

export const { setTheme } = themeSlice.actions;
export default themeSlice.reducer;
