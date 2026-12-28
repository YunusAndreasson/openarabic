import { LAYOUT } from '@/constants/layout';
import { useShouldShowMiniPlayer } from '@/hooks/audio/useShouldShowMiniPlayer';
import { useMiniPlayerHeight } from '@/hooks/audio/useMiniPlayerHeight';

/**
 * How much of the bottom of a scroll view the floating mini player covers: its
 * height plus the gap it floats at while it is showing, 0 while it is not.
 *
 * The player-only half of `useMiniPlayerClearance`, for a screen that accounts
 * for its own insets — the article reader, a modal with no tab bar, adds it to
 * the full `insets.bottom`.
 */
export function useMiniPlayerOverlap(): number {
  const shouldShowMiniPlayer = useShouldShowMiniPlayer();
  const playerHeight = useMiniPlayerHeight();
  return shouldShowMiniPlayer ? playerHeight + LAYOUT.SPACING.SMALL : 0;
}

/**
 * Bottom content padding a scrolling tab screen must reserve so its last row
 * never hides behind the floating mini player. Use it for
 * `contentContainerStyle.paddingBottom`.
 *
 * This is what is left of `usePinnedActionClearance` after the pinned CTAs moved
 * into the navigation bar: the button's own height is gone, the reason for the
 * hook is not. The mini player still floats over the list, still appears and
 * disappears mid-session, and a fixed padding would strand the last ~120pt of
 * content behind it the moment audio starts.
 *
 * No `insets.bottom` here: the tab bar and the strip under it are already
 * cleared. On Android a tab's content view ends at the top of the bar. On iOS
 * UIKit insets the scroll view past the bar itself, because every tab root sets
 * `contentInsetAdjustmentBehavior="automatic"`, and inside a tab `insets.bottom`
 * is that same distance. Adding it left a second tab bar's worth of blank page
 * under the last row.
 */
export function useMiniPlayerClearance(): number {
  return useMiniPlayerOverlap() + LAYOUT.SPACING.LARGE;
}
