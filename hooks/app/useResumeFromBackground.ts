import { useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';

const ALWAYS = (): boolean => true;

/**
 * Run an action once when the app returns after actually reaching the
 * background. The initial `active` event and inactive interruptions do not
 * count as a return.
 *
 * `countsAsLeaving` is asked as the app goes to the background, for a caller
 * that knows of a reason the learner is still here — an Android permission
 * dialog pauses the app too.
 *
 * @param onResume - Told how long the learner was away, in milliseconds.
 */
export function useResumeFromBackground(
  onResume: (awayMs: number) => void,
  enabled = true,
  countsAsLeaving: () => boolean = ALWAYS,
): void {
  const leftAtRef = useRef<number | null>(null);
  const handleResume = useEffectEvent(onResume);
  const isLeaving = useEffectEvent(countsAsLeaving);

  useEffect(() => {
    if (!enabled) {
      leftAtRef.current = null;
      return;
    }

    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'background') {
        if (leftAtRef.current === null && isLeaving()) leftAtRef.current = Date.now();
        return;
      }
      if (nextState !== 'active' || leftAtRef.current === null) return;
      const awayMs = Date.now() - leftAtRef.current;
      leftAtRef.current = null;
      handleResume(awayMs);
    });

    return () => subscription.remove();
  }, [enabled]);
}
