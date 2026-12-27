import { useEffect, useState } from 'react';
import {
  Easing,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { readCoverFrame, type CoverFrame } from '@/utils/coverFrame';

/** The reader fades in over the page first, with the photograph where it was on it. */
const HOLD_MS = 120;
const FLIGHT_MS = 380;
/** It sets out once there is a picture to see, or after this without one. */
const LONGEST_WAIT_MS = 300;
const FLIGHT_EASING = Easing.bezier(0.2, 0, 0, 1);

export interface CoverArrival {
  /** Where the photograph sets out from; null when it is in its place from the start */
  from: CoverFrame | null;
  /** 0 where it was on the page behind, 1 in its place in the reader */
  arrival: SharedValue<number>;
  hasArrived: boolean;
  /** The photograph can be seen */
  onPhotoShown: () => void;
}

/** Brings the photograph from the card that was tapped to its place in the reader. */
export function useCoverArrival(coverFrom: string | undefined): CoverArrival {
  const reducedMotion = useReducedMotion();
  // The way in is settled once, as the reader opens.
  const [from] = useState(() => (reducedMotion ? null : readCoverFrame(coverFrom)));
  const [isShown, setIsShown] = useState(false);
  const [hasArrived, setHasArrived] = useState(from === null);
  const arrival = useSharedValue(from === null ? 1 : 0);

  useEffect(() => {
    if (!from) return;
    const giveUp = setTimeout(() => setIsShown(true), LONGEST_WAIT_MS);
    return () => clearTimeout(giveUp);
  }, [from]);

  useEffect(() => {
    if (!from || !isShown) return;
    arrival.set(
      withDelay(
        HOLD_MS,
        withTiming(1, { duration: FLIGHT_MS, easing: FLIGHT_EASING }, () =>
          scheduleOnRN(setHasArrived, true),
        ),
      ),
    );
  }, [arrival, from, isShown]);

  return { from, arrival, hasArrived, onPhotoShown: () => setIsShown(true) };
}
