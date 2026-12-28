import type BottomSheet from '@gorhom/bottom-sheet';
import { useEffect, useRef } from 'react';

import { useAndroidBackHandler } from '@/hooks/ui/useAndroidBackHandler';

/**
 * Controls a BottomSheet's visibility by calling snapToIndex() / close()
 * based on the isVisible flag. Returns the ref to pass to the BottomSheet component.
 */
export function useBottomSheetVisibility(isVisible: boolean, dismissible = true) {
  const ref = useRef<BottomSheet>(null);

  useEffect(() => {
    if (isVisible) {
      // The first stop, which for most sheets is the only one.
      ref.current?.snapToIndex(0);
    } else {
      ref.current?.close();
    }
  }, [isVisible]);

  // A native Android bottom sheet dismisses on hardware/gesture back; this one
  // is JS-driven and doesn't unless we wire it up ourselves. close() replays the
  // same onClose path a swipe-to-dismiss already takes, so callers need no change.
  useAndroidBackHandler(isVisible, () => {
    if (dismissible) ref.current?.close();
  });

  return ref;
}
