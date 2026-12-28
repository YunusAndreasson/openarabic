import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import { handleError, toError } from '@/utils/errorHandling';
import { showAlert } from '@/utils/showAlert';

interface UseScreenshotAttachmentResult {
  /** The URI of the selected screenshot, or null if none selected */
  screenshotUri: string | null;
  /** Handler to open the image picker and select a screenshot */
  handleAddScreenshot: () => Promise<void>;
  /** Handler to remove the current screenshot */
  handleRemoveScreenshot: () => void;
}

/**
 * The one screenshot a learner can attach to their feedback.
 *
 * It opens the system photo picker and asks for no permission. The picker runs
 * outside the app on both platforms and hands over only the chosen image, so
 * library access would be more than the feature needs, and a learner who refused
 * it could not attach anything at all.
 *
 * @example
 * ```tsx
 * const { screenshotUri, handleAddScreenshot, handleRemoveScreenshot } =
 *   useScreenshotAttachment();
 * ```
 */
export function useScreenshotAttachment(): UseScreenshotAttachmentResult {
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);

  const handleAddScreenshot = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        exif: false,
      });

      if (!result.canceled && result.assets[0]) {
        setScreenshotUri(result.assets[0].uri);
      }
    } catch (error) {
      void handleError(toError(error), {
        showToast: false,
        analyticsEventName: 'Screenshot_Picker_Error',
      });
      showAlert('Couldn’t open photo library', 'Try again.');
    }
  }, []);

  const handleRemoveScreenshot = useCallback(() => {
    setScreenshotUri(null);
  }, []);

  return {
    screenshotUri,
    handleAddScreenshot,
    handleRemoveScreenshot,
  };
}
