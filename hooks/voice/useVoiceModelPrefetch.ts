/**
 * WHEN to fetch the voice model. The only place `voiceEnabled` is consulted
 * about downloads.
 *
 * Toggling voice off pauses Qwen. Lifecycle cleanups never cancel a transfer,
 * so navigating away during a download keeps the background task alive.
 *
 * VoiceGradingProvider combines the signed-in session and the persisted voice
 * preference after PersistGate has rehydrated the device.
 */
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { pauseVoicePrefetch, probeVoiceModel, requestVoiceModel } from '@/services/voiceModelStore';

export function useVoiceModelPrefetch({ active }: { active: boolean }): void {
  useEffect(() => {
    if (!active) return pauseVoicePrefetch();
    void requestVoiceModel({ reason: 'prefetch' });
    // No cleanup. See the file header — a cleanup here is what used to destroy
    // the download and its resume state.
  }, [active]);

  // A transfer can complete while the app is suspended (it is an OS background
  // task). On iOS the process can even be terminated first, in which case the
  // library's `done` handler never ran and our in-memory state still says
  // "downloading". Check the cache again when the app returns to the foreground.
  useEffect(() => {
    if (!active) return;
    const subscription = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next !== 'active') return;
      void probeVoiceModel();
    });
    return () => {
      subscription.remove();
    };
  }, [active]);
}
