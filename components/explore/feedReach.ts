import { createContext, useContext, useSyncExternalStore } from 'react';

import type { ExternalStore } from '@/utils/createExternalStore';

/**
 * How far down the feed the learner has been, with one screen to spare. It only
 * grows, so what has loaded stays loaded.
 */
export const FeedReach = createContext<ExternalStore<number> | null>(null);

/** Whether the feed has come within a screen of `top`. Always, outside a feed. */
export function useFeedReached(top: number | null): boolean {
  const reach = useContext(FeedReach);
  const subscribe = (listener: () => void) => reach?.subscribe(listener) ?? (() => undefined);
  return useSyncExternalStore(
    subscribe,
    () => reach === null || (top !== null && reach.get() >= top),
  );
}
