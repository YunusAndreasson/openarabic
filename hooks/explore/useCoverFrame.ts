import { useId, useRef } from 'react';
import type { HostInstance } from 'react-native';
import { makeMutable, useAnimatedStyle } from 'react-native-reanimated';

import type { CoverFrame } from '@/utils/coverFrame';

/** The card tapped last, and whether its photograph is out, on its way into the reader. */
const tappedCard = makeMutable('');
const isOut = makeMutable(false);

/** Called by the reader, on the UI thread, as the photograph sets out and as it lands. */
export function setCoverOut(out: boolean): void {
  'worklet';
  isOut.set(out);
}

/**
 * Where a card's cover is as it is pressed, so the reader can open from there.
 * Measured when the finger lands, and there to read by the time it lifts.
 *
 * There is one photograph: `awayStyle` empties the card while the reader has it.
 */
export function useCoverFrame(radius: number) {
  const card = useId();
  const coverRef = useRef<HostInstance>(null);
  const frame = useRef<CoverFrame | undefined>(undefined);
  const awayStyle = useAnimatedStyle(() => ({
    opacity: isOut.get() && tappedCard.get() === card ? 0 : 1,
  }));

  return {
    coverRef,
    awayStyle,
    measureCover: () => {
      frame.current = undefined;
      coverRef.current?.measureInWindow((x, y, width) => {
        frame.current = { x, y, width, radius };
      });
    },
    getCoverFrame: () => {
      tappedCard.set(card);
      return frame.current;
    },
  };
}
