import { AccessibilityInfo, Platform } from 'react-native';

import { createExternalStore } from '@/utils/createExternalStore';

let unsubscribe: (() => void) | undefined;

/** One listener for every text on screen, attached with the first of them. */
const boldText = createExternalStore(false, {
  onFirstSubscribe: () => {
    if (Platform.OS !== 'ios') return;
    void AccessibilityInfo.isBoldTextEnabled().then(
      enabled => boldText.set(enabled),
      () => undefined,
    );
    const subscription = AccessibilityInfo.addEventListener('boldTextChanged', enabled =>
      boldText.set(enabled),
    );
    unsubscribe = () => subscription.remove();
  },
  onLastUnsubscribe: () => {
    unsubscribe?.();
    unsubscribe = undefined;
  },
});

/**
 * Whether the reader has turned on Bold Text (Settings → Accessibility → Display
 * & Text Size). iOS thickens its own typeface for them and leaves a bundled one
 * alone, so text set in Inter has to take the heavier face itself.
 *
 * Always `false` on Android, which reports no such setting to React Native.
 */
export const useBoldText = (): boolean => boldText.useValue();
