import { useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/providers';
import { readingProgressQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { useAuth } from '@/hooks/auth/useAuth';
import { accountTeardown } from '@/services/accountLifecycle';
import { ReadingProgressService } from '@/services/readingProgress';
import { guestProgressReset } from '@/store/guestLibrarySlice';
import { useAppDispatch } from '@/store/hooks';
import { ToastType } from '@/types/enums';
import { handleError } from '@/utils/errorHandling';
import { commitFeedback, warningFeedback } from '@/utils/haptics';
import { showAlert } from '@/utils/showAlert';

/** Signing out, and deleting reading progress: each asks first. */
export const useAccountActions = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const handleSignOut = () => {
    // Sign-out drops writes that have not landed, so say so first. Not only the
    // paused ones: connected to a dead network, a write is still being retried.
    const unsynced = queryClient
      .getMutationCache()
      .getAll()
      .some(mutation => mutation.state.status === 'pending');
    showAlert(
      STRINGS.SIGN_OUT,
      unsynced ? STRINGS.SIGN_OUT_UNSYNCED : STRINGS.SIGN_OUT_CONFIRMATION,
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.SIGN_OUT,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                if (!user) return;
                await accountTeardown.begin(user.id, 'signOut');
              } catch (error) {
                showAlert(
                  STRINGS.FAILED_TO_SIGN_OUT,
                  error instanceof Error ? error.message : STRINGS.PLEASE_TRY_AGAIN,
                );
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  };

  const handleDeleteReadingProgress = () => {
    // No haptic here: opening a confirmation is not an error. The alert's red
    // button carries the warning.
    showAlert(
      STRINGS.RESET_READING_PROGRESS,
      STRINGS.THIS_WILL_DELETE_ALL_READING_PROGRESS,
      [
        {
          text: STRINGS.CANCEL,
          style: 'cancel',
        },
        {
          text: STRINGS.DELETE,
          style: 'destructive',
          onPress: () =>
            void (async () => {
              try {
                // Delete all reading progress from database (or reset to 0 if RLS blocks DELETE)
                if (!user) {
                  dispatch(guestProgressReset());
                  commitFeedback();
                  showToast(
                    STRINGS.READING_PROGRESS_RESET_SUCCESSFULLY,
                    undefined,
                    ToastType.SUCCESS,
                  );
                  return;
                }
                await ReadingProgressService.deleteAllProgress(user.id);
                // The device's guest copy too, or the old positions come back on
                // sign-out and are imported into the next account.
                dispatch(guestProgressReset());

                // Reset, not invalidate: the old positions must not stay on
                // screen while the refetch is in flight, so the entries go back
                // to their initial state and every mounted one refetches the
                // fresh (empty or reset) rows. Removing them and then calling
                // refetchQueries — as this did — refetched nothing: refetch only
                // touches entries that exist, and removal had just deleted them.
                await Promise.all([
                  queryClient.resetQueries({
                    queryKey: readingProgressQueries.bulk(user.id).queryKey,
                  }),
                  queryClient.resetQueries({
                    queryKey: readingProgressQueries.readingList(user.id).queryKey,
                  }),
                ]);

                // A toast, not a dialog: there is nothing to answer, and the
                // settings screen itself shows no reading position to update.
                commitFeedback();
                showToast(
                  STRINGS.READING_PROGRESS_RESET_SUCCESSFULLY,
                  undefined,
                  ToastType.SUCCESS,
                );
              } catch (error) {
                warningFeedback();
                showAlert(STRINGS.RESET_READING_PROGRESS_FAILED_TITLE, STRINGS.PLEASE_TRY_AGAIN);
                void handleError(error, { showToast: false });
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  };

  return { handleSignOut, handleDeleteReadingProgress };
};
