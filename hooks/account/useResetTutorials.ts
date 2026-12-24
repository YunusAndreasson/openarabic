import { useTutorialContext } from '@/components/providers';
import { STRINGS } from '@/constants/strings';
import { handleError } from '@/utils/errorHandling';
import { errorFeedback, successFeedback } from '@/utils/haptics';
import { resetOnboarding } from '@/utils/onboardingStorage';
import { showAlert } from '@/utils/showAlert';

/** Every tip and the first-run intro, shown again after a yes. */
export function useResetTutorials(): () => void {
  const { resetAllTutorials } = useTutorialContext();

  return () => {
    showAlert(
      STRINGS.RESET_TUTORIALS_TITLE,
      STRINGS.RESET_TUTORIALS_MESSAGE,
      [
        { text: STRINGS.CANCEL, style: 'cancel' },
        {
          text: STRINGS.RESET,
          onPress: () =>
            void (async () => {
              try {
                await resetAllTutorials();
                // Also re-enable the first-run intro + Get started checklist
                await resetOnboarding();
                successFeedback();
              } catch (error) {
                errorFeedback();
                void handleError(error, {
                  toastMessage: STRINGS.RESET_TUTORIALS_FAILED,
                  analyticsEventName: 'Reset_Tutorials_Failed',
                });
              }
            })(),
        },
      ],
      { cancelable: true },
    );
  };
}
