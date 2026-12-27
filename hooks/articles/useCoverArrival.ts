import { useEffect, useState } from 'react';
import {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedReaction,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { setCoverOut } from '@/hooks/explore/useCoverFrame';
import { readCoverFrame, type CoverFrame } from '@/utils/coverFrame';

const FLIGHT_MS = 380;
const FLIGHT_EASING = Easing.bezier(0.2, 0, 0, 1);
/** Two frames, for the photograph to be drawn before it moves. */
const FIRST_FRAMES_MS = 32;
/** It sets out once there is a picture to see, or after this without one. */
const LONGEST_WAIT_MS = 300;
/** How far along the photograph is when the page behind it is solid. */
const PAGE_SOLID_AT = 0.9;

export interface CoverArrival {
  /** Where the photograph sets out from; null when it is in its place from the start */
  from: CoverFrame | null;
  /** 0 where it was on the page behind, 1 in its place in the reader */
  arrival: SharedValue<number>;
  /** 0 while the page behind shows through, 1 once the reader covers it */
  pageOpacity: SharedValue<number>;
  /** The page behind has started to go */
  hasSetOut: boolean;
  hasArrived: boolean;
  /** The photograph is on the screen */
  onPhotoShown: () => void;
}

/**
 * Brings the photograph from the card that was tapped to its place in the reader.
 *
 * The reader is mounted clear, over the page the card is on. The photograph lies
 * exactly over the card's until it is drawn, so waiting for it shows nothing. Then
 * it sets out, the card is emptied, and the reader's own page fades in behind it.
 * With Reduce Motion nothing travels and the reader fades in as it is.
 */
export function useCoverArrival(coverFrom: string | undefined): CoverArrival {
  const reducedMotion = useReducedMotion();
  // The way in is settled once, as the reader opens.
  const [tapped] = useState(() => readCoverFrame(coverFrom));
  const [from] = useState(reducedMotion ? null : tapped);
  const [isShown, setIsShown] = useState(false);
  const [hasArrived, setHasArrived] = useState(tapped === null);
  const arrival = useSharedValue(tapped === null ? 1 : 0);
  const pageOpacity = useDerivedValue(() =>
    interpolate(arrival.get(), [0, PAGE_SOLID_AT], [0, 1], 'clamp'),
  );

  useEffect(() => {
    if (!tapped) return;
    const giveUp = setTimeout(() => setIsShown(true), LONGEST_WAIT_MS);
    return () => clearTimeout(giveUp);
  }, [tapped]);

  useEffect(() => {
    if (!tapped || !isShown) return;
    arrival.set(
      withDelay(
        FIRST_FRAMES_MS,
        withTiming(
          1,
          // Without travel this is only a fade, which Reduce Motion allows.
          { duration: FLIGHT_MS, easing: FLIGHT_EASING, reduceMotion: ReduceMotion.Never },
          () => scheduleOnRN(setHasArrived, true),
        ),
        ReduceMotion.Never,
      ),
    );
  }, [arrival, tapped, isShown]);

  const travels = from !== null;
  useAnimatedReaction(
    () => travels && arrival.get() > 0 && arrival.get() < 1,
    (out, previous) => {
      if (out !== (previous ?? false)) setCoverOut(out);
    },
  );
  // Closed on the way in, the reader takes its photograph with it.
  useEffect(() => () => setCoverOut(false), []);

  return {
    from,
    arrival,
    pageOpacity,
    hasSetOut: tapped === null || isShown,
    hasArrived,
    onPhotoShown: () => setIsShown(true),
  };
}
