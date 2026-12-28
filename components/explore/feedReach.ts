import { createContext, useContext, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';

import type { ExternalStore } from '@/utils/createExternalStore';

/**
 * How far down the feed the learner has seen. It only grows, so what has loaded
 * stays loaded.
 */
export const FeedReach = createContext<ExternalStore<number> | null>(null);

/** Whether the learner has seen the feed as far down as this. Always, outside a feed. */
function useFeedReached(point: number | null): boolean {
  const reach = useContext(FeedReach);
  const subscribe = (listener: () => void) => reach?.subscribe(listener) ?? (() => undefined);
  return useSyncExternalStore(
    subscribe,
    () => reach === null || (point !== null && reach.get() >= point),
  );
}

/**
 * Which of its pictures a shelf may load, from its place in the feed.
 *
 * The first ones when it is within a screen, or as soon as the page moves at all: a
 * hard flick covers a screen before a picture can load, and ran into rows of empty
 * frames. The rest of them once the whole shelf has been on the screen.
 */
export function useShelfReach(place: { top: number; bottom: number } | null) {
  const { height } = useWindowDimensions();
  return {
    isNear: useFeedReached(place && Math.min(place.top - height, height + 1)),
    isInSight: useFeedReached(place?.bottom ?? null),
  };
}
