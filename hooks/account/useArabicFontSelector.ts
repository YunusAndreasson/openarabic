import { useCallback } from 'react';

import { ARABIC_FONT_OPTIONS, type ArabicFontOption } from '@/constants/arabicFontOptions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectArabicFont,
  selectArabicFontSize,
  setArabicFont,
  setArabicFontSize,
  type ArabicFontName,
} from '@/store/settingsSlice';

export interface UseArabicFontSelectorResult {
  selectedFont: ArabicFontName;
  selectedFontSize: number;
  fontOptions: readonly ArabicFontOption[];
  selectFont: (fontName: ArabicFontName) => void;
  setFontSize: (size: number) => void;
}

export const useArabicFontSelector = (): UseArabicFontSelectorResult => {
  const dispatch = useAppDispatch();
  // Resolved so the picker marks the face that is actually rendering. An
  // unfamiliar persisted name left all five cards unselected while the account
  // row above claimed "Noto Sans".
  const selectedFont = useAppSelector(selectArabicFont);
  // Clamped, not raw: the slider cannot represent a value outside its own range,
  // so a persisted out-of-range size would leave the thumb pinned at one end
  // while the readout claimed something else — and dragging from there would
  // read as the control lying about what it is set to.
  const selectedFontSize = useAppSelector(selectArabicFontSize);

  const selectFont = useCallback(
    (fontName: ArabicFontName) => {
      dispatch(setArabicFont(fontName));
    },
    [dispatch],
  );

  const setFontSize = useCallback(
    (size: number) => {
      dispatch(setArabicFontSize(size));
    },
    [dispatch],
  );

  return {
    selectedFont,
    selectedFontSize,
    fontOptions: ARABIC_FONT_OPTIONS,
    selectFont,
    setFontSize,
  };
};
