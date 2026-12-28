import { AppState } from 'react-native';

import { isMicPermissionPending } from '@/lib/voice/recording';

/**
 * Has the learner left the app? Not while they are answering the microphone
 * dialog, which on Android pauses the app and reads as `background`.
 */
export function hasLeftTheApp(): boolean {
  return AppState.currentState === 'background' && !isMicPermissionPending();
}
