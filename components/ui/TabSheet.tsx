import { useIsFocused } from 'expo-router';
import { createContext, Fragment, use, useId, useLayoutEffect, type ReactNode } from 'react';

import { createExternalStore } from '@/utils/createExternalStore';

interface HostedSheet {
  id: string;
  sheet: ReactNode;
}

const hostedSheets = createExternalStore<readonly HostedSheet[]>([]);

/** True for everything inside the tabs, whose screens end at the tab bar. */
export const InsideTabsContext = createContext(false);

/**
 * Presents a sheet over the whole window when it is opened from a tab.
 *
 * Drawn where it was declared, a tab's sheet belongs to that tab: the header and
 * the tab bar stayed lit above and below its scrim, and the mini player, which
 * floats over all of it, covered the last option. `TabSheetHost` draws it above
 * them instead.
 *
 * Outside the tabs the sheet stays where it is. A modal screen fills the window
 * already, and on iOS it is a view controller above the root view, which the
 * host could never draw over.
 */
export function TabSheet({ children }: { children: ReactNode }) {
  return use(InsideTabsContext) ? <HostedTabSheet>{children}</HostedTabSheet> : children;
}

function HostedTabSheet({ children }: { children: ReactNode }) {
  const id = useId();
  // A link can open another screen while the sheet is up; it goes with its tab.
  const isFocused = useIsFocused();

  // Before paint, and again on every render: the host shows what the owner last drew.
  useLayoutEffect(() => {
    if (!isFocused) return;
    hostedSheets.update(sheets =>
      sheets.some(hosted => hosted.id === id)
        ? sheets.map(hosted => (hosted.id === id ? { id, sheet: children } : hosted))
        : [...sheets, { id, sheet: children }],
    );
  }, [children, id, isFocused]);

  useLayoutEffect(() => {
    if (!isFocused) return undefined;
    return () => hostedSheets.update(sheets => sheets.filter(hosted => hosted.id !== id));
  }, [id, isFocused]);

  return null;
}

/** Mounted once, after everything a tab's sheet has to cover. */
export function TabSheetHost() {
  return hostedSheets.useValue().map(({ id, sheet }) => <Fragment key={id}>{sheet}</Fragment>);
}
