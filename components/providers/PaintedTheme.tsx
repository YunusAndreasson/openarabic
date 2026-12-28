import { useIsFocused } from 'expo-router';
import {
  startTransition,
  use,
  useDeferredValue,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { useColorScheme } from 'react-native';

import { SYSTEM_THEME, Theme } from '@/constants/colors';
import { PaintedThemeContext, useSelectedTheme } from '@/hooks/theme/useThemeDetection';

/**
 * Repaints the app in the chosen theme without blocking the tap that chose it.
 *
 * Every themed component used to subscribe to the store, and a store change
 * renders synchronously: the picker froze on its pressed row until every mounted
 * screen had repainted. The deferred value renders in slices instead, so the
 * picker's own tick moves at once and the new theme lands in one piece.
 *
 * "System" becomes Light or Dark here. The scheme read is the phone's own only
 * while the app overrides nothing, which `useSystemUITheme` sees to.
 */
export function PaintedThemeProvider({ children }: PropsWithChildren) {
  const choice = useSelectedTheme();
  const phoneTheme = useColorScheme() === 'light' ? Theme.Light : Theme.Dark;
  const theme = useDeferredValue(choice === SYSTEM_THEME ? phoneTheme : choice);
  return <PaintedThemeContext value={theme}>{children}</PaintedThemeContext>;
}

/**
 * One tab's theme. A tab out of sight repaints after the one in view, so the
 * learner waits for a single screen rather than four. Opening it before then
 * paints it at once.
 */
export function TabThemeProvider({ children }: PropsWithChildren) {
  const focused = useIsFocused();
  const painted = use(PaintedThemeContext);
  const [held, setHeld] = useState<Theme | null>(painted);
  // What it showed in view it keeps. A text opened right after a change of theme takes
  // the focus from the tab under it, which went back to the old theme in plain sight.
  if (focused && held !== painted) setHeld(painted);

  useEffect(() => {
    startTransition(() => setHeld(painted));
  }, [painted]);

  return <PaintedThemeContext value={held}>{children}</PaintedThemeContext>;
}
