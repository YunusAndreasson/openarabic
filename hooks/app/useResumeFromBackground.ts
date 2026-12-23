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
 */
export function useResumeFromBackground(
  onResume: () => void,
  enabled = true,
  countsAsLeaving: () => boolean = ALWAYS,
): void {
  const wasBackgroundedRef = useRef(false);
  const handleResume = useEffectEvent(onResume);
  const isLeaving = useEffectEvent(countsAsLeaving);

  useEffect(() => {
    if (!enabled) {
      wasBackgroundedRef.current = false;
      return;
    }

    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'background') {
        wasBackgroundedRef.current ||= isLeaving();
        return;
      }
      if (nextState !== 'active' || !wasBackgroundedRef.current) return;
      wasBackgroundedRef.current = false;
      handleResume();
    });

    return () => subscription.remove();
  }, [enabled]);
}
