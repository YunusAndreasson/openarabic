import type { ViewStyle } from 'react-native';
import type { CSSStyle } from 'react-native-reanimated';
import { useReducedMotion } from 'react-native-reanimated';

import { PRESS_SCALE, TIMING_CONFIG } from '@/constants/animation';

/**
 * Lifts a row while it is being dragged.
 *
 * Only the drag. Every row used to shrink on entering edit mode as well, which
 * pulled the whole list off the page's gutters to say what the handles and
 * remove buttons already say.
 *
 * The lift survives Reduce Motion because it is how the dragged row says which
 * one it is; only the travel goes. That is explicit because Reanimated's CSS API,
 * which is what `transitionProperty` is, has no reduced-motion handling.
 */
export function useDragLift(isBeingDragged: boolean): CSSStyle<ViewStyle> {
  const reduceMotion = useReducedMotion();
  const transform = [{ scale: isBeingDragged ? PRESS_SCALE.DRAG_UP : 1 }];

  return reduceMotion
    ? { transform }
    : {
        transform,
        transitionProperty: 'transform',
        transitionDuration: `${TIMING_CONFIG.MEDIUM.duration}ms`,
        transitionTimingFunction: 'ease-out',
      };
}
