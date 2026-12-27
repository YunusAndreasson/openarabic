import { useRef } from 'react';
import type { HostInstance } from 'react-native';

import type { CoverFrame } from '@/utils/coverFrame';

/**
 * Where a card's cover is as it is pressed, so the reader can open from there.
 * Measured when the finger lands, and there to read by the time it lifts.
 */
export function useCoverFrame(radius: number) {
  const coverRef = useRef<HostInstance>(null);
  const frame = useRef<CoverFrame | undefined>(undefined);

  return {
    coverRef,
    measureCover: () => {
      frame.current = undefined;
      coverRef.current?.measureInWindow((x, y, width) => {
        frame.current = { x, y, width, radius };
      });
    },
    getCoverFrame: () => frame.current,
  };
}
