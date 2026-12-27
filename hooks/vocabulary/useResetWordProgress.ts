import { onlineManager, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useToast } from '@/components/providers';
import { fsrsQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';
import type { RootId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import { handleError } from '@/utils/errorHandling';
import { createResetFSRSUpdate } from '@/utils/fsrsInitializers';
import { commitFeedback, warningFeedback } from '@/utils/haptics';
import { managedRequest } from '@/utils/supabaseHelpers';
import { showAlert } from '@/utils/showAlert';

interface UseResetWordProgressResult {
  /** Confirm with the user (destructive), then reset the word's FSRS progress. */
  confirmReset: (rootId: RootId) => void;
  isResetting: boolean;
}

/**
 * Resets a leech's FSRS progress so it starts over as a brand-new word — the
 * honest move when a word has become hopelessly tangled. Writes the canonical
 * "new card" state via the existing direct UPDATE (no migration, no review log),
 * confirming first since it discards the word's accumulated schedule.
 */
export function useResetWordProgress(): UseResetWordProgressResult {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();

  const { mutate, isPending } = useMutation({
    mutationFn: async (rootId: RootId) => {
      if (!user?.id) throw new Error(STRINGS.PLEASE_SIGN_IN_TO_ADD_WORDS);
      // Managed: the mutation cache reports a failure once, after the last
      // retry, instead of the service reporting every attempt.
      return studyWordsFSRSService.updateWordAndReview(
        user.id,
        rootId,
        createResetFSRSUpdate(),
        managedRequest(),
      );
    },
    onSuccess: () => {
      if (user?.id) {
        void fsrsQueries.invalidateAll(queryClient, user.id);
      }
      commitFeedback();
      showToast(STRINGS.WORD_PROGRESS_RESET, undefined, ToastType.SUCCESS);
    },
    onError: (error: Error) => {
      warningFeedback();
      void handleError(error, { toastMessage: STRINGS.FAILED_TO_RESET_WORD_PROGRESS });
    },
  });

  const confirmReset = useCallback(
    (rootId: RootId) => {
      // Offline the write would wait, unseen, and be gone after a restart.
      if (!onlineManager.isOnline()) {
        showToast(STRINGS.NO_INTERNET_CONNECTION, undefined, ToastType.ERROR);
        return;
      }
      showAlert(
        STRINGS.RESET_WORD_PROGRESS,
        STRINGS.RESET_WORD_PROGRESS_CONFIRM,
        [
          { text: STRINGS.CANCEL, style: 'cancel' },
          { text: STRINGS.RESET, style: 'destructive', onPress: () => mutate(rootId) },
        ],
        { cancelable: true },
      );
    },
    [mutate, showToast],
  );

  return { confirmReset, isResetting: isPending };
}
