import { STRINGS } from '@/constants/strings';
import { useStudyWordMutations } from '@/hooks/articles/useStudyWordMutations';
import type { RootId } from '@/types/branded.types';
import { commitFeedback } from '@/utils/haptics';
import { showAlert } from '@/utils/showAlert';

/**
 * Takes a word out of practice, asking first: its review history goes with it,
 * and adding the word back starts from zero.
 */
export function useRemoveWord() {
  const { handleRootPress } = useStudyWordMutations();

  return (rootId: RootId, onRemove?: () => void) => {
    showAlert(
      STRINGS.REMOVE_WORD_TITLE,
      STRINGS.REMOVE_WORD_CONFIRM,
      [
        { text: STRINGS.CANCEL, style: 'cancel' },
        {
          text: STRINGS.REMOVE,
          style: 'destructive',
          onPress: () => {
            // Explicit intent, so a stale cache can never turn this into a
            // re-add. The optimistic cache update removes the word at once; a
            // failure reverts it and is reported once, by the mutation's own
            // onError (toast, warning haptic and Sentry).
            void handleRootPress(rootId, 'remove', {
              // As the word goes, not as the button is pressed: a removal that
              // never started neither buzzes nor leaves the word's page.
              onAllowed: () => {
                commitFeedback();
                onRemove?.();
              },
            });
          },
        },
      ],
      { cancelable: true },
    );
  };
}
