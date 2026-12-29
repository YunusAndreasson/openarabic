import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as Sentry from '@sentry/react-native';
import { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedInput } from '@/components/primitives/ThemedInput';
import { IconButton } from '@/components/ui';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useScreenshotAttachment } from '@/hooks/account';
import { useAuth } from '@/hooks/auth/useAuth';
import pkg from '@/package.json';
import {
  FEEDBACK_SCREENSHOTS_BUCKET,
  uploadFeedbackScreenshot,
} from '@/services/feedbackScreenshots';
import { handleError } from '@/utils/errorHandling';
import { isKnownOffline } from '@/utils/network';
import { fillTemplate } from '@/utils/fillTemplate';
import { showAlert } from '@/utils/showAlert';

/**
 * The feedback form. Content only: the route renders it inside a
 * `ScreenScaffold`, whose scroll view is keyboard-aware (iOS insets the
 * content by the keyboard; Android resizes the window). It used to bring its
 * own KeyboardAvoidingView and ScrollView, with a guessed 90pt offset for the
 * header, and a raw TextInput with no app font or selection colour.
 */
export const FeedbackForm = memo(() => {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Screenshot attachment with permission handling
  const { screenshotUri, handleAddScreenshot, handleRemoveScreenshot } = useScreenshotAttachment();

  const isEmpty = message.trim().length === 0;

  const handleSubmit = useCallback(async () => {
    setIsSubmitting(true);

    try {
      const disconnected = await isKnownOffline();
      setOffline(disconnected);
      if (disconnected) return;
      let screenshotUrl: string | null = null;
      let screenshotPath: string | null = null;

      // The bucket is private and owner-only, so only a signed-in learner can attach one (the
      // button is hidden otherwise). A failed upload never blocks the feedback itself.
      const userId = user?.id;
      if (screenshotUri && userId) {
        try {
          const screenshot = await uploadFeedbackScreenshot(userId, screenshotUri);
          screenshotPath = screenshot.path;
          screenshotUrl = screenshot.url;
        } catch (uploadError) {
          Sentry.captureException(uploadError, {
            tags: { location: 'feedback_screenshot_upload' },
            level: 'warning',
          });
        }
      }

      // Use Sentry's captureFeedback API. The signed link expires; the path still finds the
      // object in the dashboard after that.
      const screenshotNote = screenshotPath
        ? `\n\nScreenshot: ${screenshotUrl ?? '(no link)'}\nStorage: ${FEEDBACK_SCREENSHOTS_BUCKET}/${screenshotPath}`
        : '';
      const feedbackMessage = `${message.trim()}${screenshotNote}`;

      // The user and the metadata belong to THIS feedback event only. They used
      // to be set on the global scope and never cleared, so every error for the
      // rest of the session — another account's included, after a sign-out —
      // was filed under this learner's email and carried their screenshot URL.
      Sentry.withScope(scope => {
        scope.setUser({
          email: user?.email || undefined,
          id: user?.id || undefined,
          username: user?.email?.split('@')[0] || undefined,
        });
        scope.setContext('feedback_metadata', {
          app_version: pkg.version,
          submitted_at: new Date().toISOString(),
          message_length: message.trim().length,
          has_screenshot: !!screenshotPath,
          screenshot_url: screenshotUrl || undefined,
          screenshot_path: screenshotPath || undefined,
        });
        Sentry.captureFeedback(
          {
            name: user?.email?.split('@')[0] || 'Anonymous',
            email: user?.email || 'no-email@example.com',
            message: feedbackMessage,
          },
          undefined,
          scope,
        );
      });

      router.back();
    } catch (error) {
      void handleError(error, {
        showToast: false,
        analyticsEventName: 'Feedback_Capture_Error',
      });

      // Keep the draft on screen. The native acknowledgement dismisses this
      // message; Send remains the explicit way to try again.
      showAlert(STRINGS.FEEDBACK_ERROR_TITLE, STRINGS.FEEDBACK_ERROR_MESSAGE);
    } finally {
      setIsSubmitting(false);
    }
  }, [message, user?.email, user?.id, screenshotUri]);

  return (
    <View style={styles.content}>
      <View style={styles.messageField}>
        <ThemedInput
          accessibilityLabel={STRINGS.FEEDBACK_MESSAGE_LABEL}
          placeholder={STRINGS.FEEDBACK_PLACEHOLDER}
          value={message}
          onChangeText={setMessage}
          multiline
          autoFocus
          editable={!isSubmitting}
        />
      </View>

      {screenshotUri ? (
        <View style={styles.screenshotPreview}>
          <Image
            accessibilityIgnoresInvertColors
            source={{ uri: screenshotUri }}
            style={styles.screenshotImage}
            contentFit="cover"
            cachePolicy="none"
          />
          <View style={styles.removeButton}>
            <IconButton
              accessibilityLabel={STRINGS.FEEDBACK_SCREENSHOT_REMOVE_A11Y}
              disabled={isSubmitting}
              icon="close"
              size="small"
              tone="destructive"
              onPress={handleRemoveScreenshot}
            />
          </View>
        </View>
      ) : user ? (
        // Attachments go to an owner-only bucket, so they need a signed-in learner.
        <ThemedButton
          allowTitleWrap
          fullWidth
          disabled={isSubmitting}
          icon="image"
          style={styles.addScreenshotButton}
          title={STRINGS.FEEDBACK_SCREENSHOT_LABEL}
          variant="outlined"
          onPress={() => void handleAddScreenshot()}
        />
      ) : null}

      <View style={styles.metaRow}>
        <ThemedText type="caption">
          {user?.email
            ? fillTemplate(STRINGS.FEEDBACK_EMAIL_INCLUDED, { email: user.email })
            : STRINGS.FEEDBACK_EMAIL_UNAVAILABLE}
        </ThemedText>
      </View>

      {offline && (
        <ThemedText accessibilityRole="alert" type="body" colorName="secondaryText">
          {STRINGS.NO_INTERNET_CONNECTION}
        </ThemedText>
      )}
      <ThemedButton
        title={
          isSubmitting
            ? STRINGS.FEEDBACK_SENDING
            : offline
              ? STRINGS.RETRY
              : STRINGS.FEEDBACK_SUBMIT
        }
        onPress={() => void handleSubmit()}
        disabled={isEmpty}
        loading={isSubmitting}
        allowTitleWrap
        fullWidth
        variant={isEmpty ? 'outlined' : 'filled'}
        style={styles.submitButton}
      />
    </View>
  );
});

FeedbackForm.displayName = 'FeedbackForm';

const styles = StyleSheet.create({
  // The scaffold supplies the bottom padding (and the home-indicator inset).
  content: {
    paddingHorizontal: LAYOUT.SPACING.LARGE,
  },
  // With ThemedInput's own TINY margin, the SMALL gap the field always had.
  messageField: {
    marginBottom: LAYOUT.SPACING.TINY,
  },
  metaRow: {
    marginBottom: LAYOUT.SPACING.MEDIUM,
  },
  // Dashed edge marks this as a drop/pick target rather than a committing
  // action. Everything else — height, radius, press feel — is the outlined
  // ThemedButton underneath.
  addScreenshotButton: {
    borderStyle: 'dashed',
    marginBottom: LAYOUT.SPACING.MEDIUM,
    paddingVertical: LAYOUT.SPACING.LARGE,
  },
  screenshotPreview: {
    position: 'relative',
    marginBottom: LAYOUT.SPACING.MEDIUM,
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
    overflow: 'hidden',
  },
  screenshotImage: {
    width: '100%',
    height: LAYOUT.INPUT.MULTILINE_HEIGHT,
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
  },
  removeButton: {
    position: 'absolute',
    right: LAYOUT.SPACING.SMALL,
    top: LAYOUT.SPACING.SMALL,
  },
  submitButton: {
    marginTop: LAYOUT.SPACING.SMALL,
  },
});
