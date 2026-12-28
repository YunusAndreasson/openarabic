import { useSegments } from 'expo-router';
import type { PropsWithChildren } from 'react';

import { ToastProvider } from '@/components/providers/ToastProvider';
import { LAYOUT } from '@/constants/layout';
import { useMiniPlayerOverlap } from '@/hooks/audio/useMiniPlayerClearance';
import { useIsTabBarHidden } from '@/hooks/ui/useTabBarAutoHide';

/**
 * The app-wide toasts. On a tab they sit above the tab bar and the mini player,
 * as the reader's do: docked to the top they covered the screen's title and the
 * header button that had just been pressed. Everywhere else the bottom belongs
 * to a keyboard or to the grade buttons, so they stay at the top.
 */
export function RootToastProvider({ children }: PropsWithChildren) {
  const onTab = useSegments()[0] === '(tabs)';
  const playerOverlap = useMiniPlayerOverlap();
  const tabBarHeight = useIsTabBarHidden() ? 0 : LAYOUT.BOTTOM_BAR.HEIGHT;

  return (
    <ToastProvider
      defaultPosition={onTab ? 'bottom' : 'top'}
      bottomOffset={onTab ? tabBarHeight + playerOverlap : 0}
    >
      {children}
    </ToastProvider>
  );
}
