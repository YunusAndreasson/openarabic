import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';

import { ErrorState } from '@/components/common/ErrorState';
import { ThemedView } from '@/components/primitives/ThemedView';
import { STRINGS } from '@/constants/strings';

interface RootErrorFallbackProps {
  /** Renders the app again in place. */
  readonly resetError: () => void;
}

/**
 * The whole app, after an error no screen boundary caught.
 *
 * Retry reloads the JavaScript rather than rendering again: whatever state threw
 * is still there to throw a second time, and a reload also starts an update that
 * has been downloaded, which may hold the fix. Rendering again is what is left
 * where a reload is refused, as it is in development.
 */
export function RootErrorFallback({ resetError }: RootErrorFallbackProps) {
  // An error on the first render comes before anything else has hidden it.
  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return (
    <ThemedView>
      <ErrorState
        message={STRINGS.SOMETHING_WENT_WRONG}
        onRetry={() => void Updates.reloadAsync().catch(resetError)}
      />
    </ThemedView>
  );
}
