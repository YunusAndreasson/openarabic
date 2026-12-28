import { handleError } from '@/utils/errorHandling';
import { startShortSound } from '@/utils/shortSound';

// The bundled asset itself. expo-audio resolves a module id on its own, so a
// transition no longer waits on an Asset.loadAsync round trip every time.
const TRANSITION_SOUND = require('@/assets/sounds/switch.mp3') as number;

// The queue waits on this, so it must not wait forever.
const TRANSITION_SOUND_MAX_MS = 2000;

/**
 * Plays the transition sound between playlist tracks
 * Returns a promise that resolves when the sound finishes playing
 */
export async function playTransitionSound(): Promise<void> {
  try {
    await startShortSound(TRANSITION_SOUND, { maxMs: TRANSITION_SOUND_MAX_MS }).finished;
  } catch (error) {
    // Transition sound is non-critical - silent failure
    void handleError(error, {
      showToast: false,
      captureSentry: false,
    });
  }
}
