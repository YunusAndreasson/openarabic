/**
 * Tutorial storage utilities
 * Handles AsyncStorage operations for tutorial completion state with fail-safe error handling
 */

import { TUTORIAL_STORAGE_KEYS, type TutorialId } from '@/constants/tutorials';
import { clearFlag, readFlag, setFlag } from '@/utils/createJsonStore';
import { handleError } from '@/utils/errorHandling';
import { scopedKey } from '@/constants/storageKeys';

type CompletionListener = (id: TutorialId, owner?: string | null) => void;
const listeners = new Set<CompletionListener>();
export function observeTutorialCompletion(listener: CompletionListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Check if a tutorial has been completed
 * FAIL-SAFE: Returns true (completed) on error to avoid spamming users with tutorials
 *
 * @param tutorialId - The tutorial to check
 * @returns true if completed, true on error (fail-safe)
 */
async function isTutorialCompleted(
  tutorialId: TutorialId,
  userId?: string | null,
): Promise<boolean> {
  try {
    const storageKey = TUTORIAL_STORAGE_KEYS[tutorialId];
    if (await readFlag(scopedKey(storageKey, userId))) return true;
    // A tip already seen as a guest is not news once they make an account.
    return userId ? await readFlag(storageKey) : false;
  } catch (error) {
    void handleError(error, {
      showToast: false,
      analyticsEventName: 'Tutorial_Storage_Read_Error',
    });
    // Fail-safe: default to completed to avoid tutorial spam
    return true;
  }
}

/**
 * Mark a tutorial as completed
 *
 * @param tutorialId - The tutorial to mark as completed
 */
export async function markTutorialCompleted(
  tutorialId: TutorialId,
  userId?: string | null,
): Promise<void> {
  try {
    const storageKey = TUTORIAL_STORAGE_KEYS[tutorialId];
    await setFlag(scopedKey(storageKey, userId));
    for (const listener of listeners) listener(tutorialId, userId);
  } catch (error) {
    void handleError(error, {
      showToast: false,
      analyticsEventName: 'Tutorial_Storage_Write_Error',
    });
  }
}

/**
 * Reset all tutorials (clear completion state)
 * Used by "Show tutorials again" feature in Account settings
 */
export async function resetAllTutorials(userId?: string | null): Promise<void> {
  try {
    const tutorialIds = Object.keys(TUTORIAL_STORAGE_KEYS) as TutorialId[];
    await Promise.all(
      tutorialIds.flatMap(id => {
        const storageKey = TUTORIAL_STORAGE_KEYS[id];
        const keys = userId ? [scopedKey(storageKey, userId), storageKey] : [storageKey];
        return keys.map(clearFlag);
      }),
    );
  } catch (error) {
    void handleError(error, {
      showToast: false,
      analyticsEventName: 'Tutorial_Storage_Reset_Error',
    });
    throw error; // Re-throw so caller can show error to user
  }
}

/**
 * Load all tutorial completion states
 * Used for initial state hydration in useTutorialManager
 *
 * @returns Map of tutorialId to completion state
 */
export async function loadAllTutorialStates(
  userId?: string | null,
): Promise<Record<TutorialId, boolean>> {
  const tutorialIds = Object.keys(TUTORIAL_STORAGE_KEYS) as TutorialId[];
  const states = await Promise.all(tutorialIds.map(id => isTutorialCompleted(id, userId)));

  const stateMap = {} as Record<TutorialId, boolean>;
  tutorialIds.forEach((id, index) => {
    stateMap[id] = states[index] ?? false;
  });

  return stateMap;
}
