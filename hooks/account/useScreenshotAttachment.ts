import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import { handleError, toError } from '@/utils/errorHandling';
import { USER_STORAGE_KEYS } from '@/constants/storageKeys';
import { requestPhotoLibraryAccess } from '@/utils/photoLibraryAccess';
import { showAlert } from '@/utils/showAlert';

interface UseScreenshotAttachmentOptions {
  /** User ID for permission caching (falls back to 'anonymous') */
  userId?: string;
  /** Image quality (0-1), defaults to 0.8 */
  quality?: number;
}

interface UseScreenshotAttachmentResult {
  /** The URI of the selected screenshot, or null if none selected */
  screenshotUri: string | null;
  /** Handler to open the image picker and select a screenshot */
  handleAddScreenshot: () => Promise<void>;
  /** Handler to remove the current screenshot */
  handleRemoveScreenshot: () => void;
}

/**
 * Hook for managing screenshot attachment with proper permission handling.
 *
 * Handles:
 * - Permission checking and caching of denial state
 * - Pre-disclosure alert for Google Play compliance
 * - Permission request with proper fallback
 * - Image picker launch and state management
 *
 * @example
 * ```tsx
 * const { screenshotUri, handleAddScreenshot, handleRemoveScreenshot } =
 *   useScreenshotAttachment({ userId: user?.id });
 *
 * // In render:
 * {screenshotUri ? (
 *   <ScreenshotPreview uri={screenshotUri} onRemove={handleRemoveScreenshot} />
 * ) : (
 *   <AddScreenshotButton onPress={handleAddScreenshot} />
 * )}
 * ```
 */
export function useScreenshotAttachment({
  userId,
  quality = 0.8,
}: UseScreenshotAttachmentOptions = {}): UseScreenshotAttachmentResult {
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);

  const handleAddScreenshot = useCallback(async () => {
    try {
      const canPick = await requestPhotoLibraryAccess({
        deniedKey: USER_STORAGE_KEYS.screenshotPermissionDenied(userId),
        deniedMessage: 'Allow photo access in Settings to attach screenshots.',
        disclosureTitle: 'Share screenshot?',
        disclosureMessage:
          'OpenArabic uploads the screenshot with your feedback for our team to review.',
      });
      if (!canPick) return;

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality,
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
  }, [userId, quality]);

  const handleRemoveScreenshot = useCallback(() => {
    setScreenshotUri(null);
  }, []);

  return {
    screenshotUri,
    handleAddScreenshot,
    handleRemoveScreenshot,
  };
}
