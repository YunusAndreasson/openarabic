import { useLocalSearchParams, useRouter } from 'expo-router';
import type { JSX } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedInput } from '@/components/primitives/ThemedInput';
import { ThemedText } from '@/components/primitives/ThemedText';
import { KEYBOARD_AWARE_SCROLL_PROPS, ThemedView } from '@/components/primitives/ThemedView';
import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { supabase } from '@/services/supabase';
import { getErrorCode, getPasswordError, NEW_PASSWORD_ACCESSIBILITY_HINT } from '@/utils/authUtils';
import { handleError } from '@/utils/errorHandling';
import { successFeedback } from '@/utils/haptics';

/** Supabase's code for a link that has been used or is too old. */
const LINK_EXPIRED = 'otp_expired';

/**
 * Password Reset Screen
 * Handles password reset flow when user clicks reset link from email
 */
export default function ResetPasswordScreen(): JSX.Element {
  const router = useRouter();
  // The link's own query string, as Expo Router routed it here. Read from the
  // route rather than `Linking.getInitialURL()`, which only ever returns the URL
  // that cold-launched the app — so a link tapped while the app was already
  // running (the usual case: "Forgot password", switch to Mail, tap the link)
  // was never read, and the screen bounced to /auth as "invalid or expired".
  // `access_token` and `refresh_token` arrive in the fragment of Supabase's
  // default link; `+native-intent` turns that into params.
  const {
    token,
    type,
    access_token: accessToken,
    refresh_token: refreshToken,
    error_code: linkError,
  } = useLocalSearchParams<{
    token?: string;
    type?: string;
    access_token?: string;
    refresh_token?: string;
    error_code?: string;
  }>();
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Whose password this changes, once the link has proved who it is for.
  const [account, setAccount] = useState<string>();

  // Handle password reset link and verify session
  useEffect(() => {
    const reject = (error: unknown, toastMessage: string = STRINGS.RESET_PASSWORD_LINK_INVALID) => {
      // Supabase says so itself when a link is used or too old, in the link's
      // address or in its answer. A link that arrives with neither a token nor
      // a reason lost them on the way in (OPENARABIC-TS), so it stays reported.
      const isExpired = linkError === LINK_EXPIRED || getErrorCode(error) === LINK_EXPIRED;
      void handleError(error, { toastMessage, captureSentry: !isExpired });
      router.replace(ROUTE_PATHS.AUTH);
    };

    const handleResetLink = async () => {
      try {
        // Supabase's default email link carries a session; a template that
        // links straight to the app sends a token hash instead.
        const verify =
          accessToken && refreshToken && type === 'recovery'
            ? () =>
                supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                })
            : token && type === 'recovery'
              ? () => supabase.auth.verifyOtp({ token_hash: token, type: 'recovery' })
              : undefined;

        // A session already on the device is not proof: a stale or broken link
        // would offer to change the signed-in account's password.
        if (!verify) {
          reject(new Error('Invalid or expired reset link'));
          return;
        }

        const { data, error } = await verify();
        if (error || !data.user) {
          reject(error ?? new Error('Invalid or expired reset link'));
          return;
        }
        setAccount(data.user.email ?? '');
      } catch (error) {
        reject(error, STRINGS.RESET_PASSWORD_LINK_VERIFY_FAILED);
      }
    };

    void handleResetLink();
  }, [router, token, type, accessToken, refreshToken, linkError]);

  const validatePassword = useCallback((value: string): boolean => {
    const error = getPasswordError(value);
    setPasswordError(error);
    return !error;
  }, []);

  const validateConfirmPassword = useCallback(
    (value: string): boolean => {
      if (!value) {
        setConfirmPasswordError(STRINGS.RESET_PASSWORD_CONFIRM_ERROR);
        return false;
      }
      if (value !== password) {
        setConfirmPasswordError(STRINGS.RESET_PASSWORD_MISMATCH);
        return false;
      }
      setConfirmPasswordError('');
      return true;
    },
    [password],
  );

  const handlePasswordChange = useCallback(
    (text: string) => {
      setPassword(text);
      if (passwordError) validatePassword(text);
    },
    [passwordError, validatePassword],
  );

  const handleConfirmPasswordChange = useCallback(
    (text: string) => {
      setConfirmPassword(text);
      if (confirmPasswordError) validateConfirmPassword(text);
    },
    [confirmPasswordError, validateConfirmPassword],
  );

  const handlePasswordBlur = useCallback(() => {
    if (password) validatePassword(password);
  }, [password, validatePassword]);

  const handleConfirmPasswordBlur = useCallback(() => {
    if (confirmPassword) validateConfirmPassword(confirmPassword);
  }, [confirmPassword, validateConfirmPassword]);

  const handleTogglePassword = useCallback(() => {
    setShowPassword(prev => !prev);
  }, []);

  const handleToggleConfirmPassword = useCallback(() => {
    setShowConfirmPassword(prev => !prev);
  }, []);

  const handleResetPassword = useCallback(async () => {
    const isPasswordValid = validatePassword(password);
    const isConfirmPasswordValid = validateConfirmPassword(confirmPassword);

    if (!isPasswordValid || !isConfirmPasswordValid) return;

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      });

      if (error) {
        void handleError(error, {
          toastMessage:
            error.code === 'same_password' ? STRINGS.SAME_PASSWORD : STRINGS.PASSWORD_RESET_FAILED,
          analyticsEventName: 'Password_Reset_Error',
          sentrySeverity: 'error',
          showToast: true,
        });
      } else {
        successFeedback();
        router.replace(ROUTE_PATHS.EXPLORE_TAB);
      }
    } catch (err) {
      void handleError(err, {
        toastMessage: STRINGS.PASSWORD_RESET_FAILED,
        analyticsEventName: 'Password_Reset_Error',
        sentrySeverity: 'error',
        showToast: true,
      });
    } finally {
      setLoading(false);
    }
  }, [password, confirmPassword, validatePassword, validateConfirmPassword, router]);

  // Show loading while verifying session
  if (account === undefined) {
    return (
      <ThemedView useSafeArea={true} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ThemedText type="body">{STRINGS.RESET_PASSWORD_VERIFYING}</ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView
      scrollable
      useSafeArea={true}
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      scrollViewProps={KEYBOARD_AWARE_SCROLL_PROPS}
    >
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <ThemedText align="center" type="heading1">
            {STRINGS.RESET_PASSWORD_TITLE}
          </ThemedText>
          <ThemedText align="center" colorName="secondaryText">
            {account}
          </ThemedText>
        </View>

        {/* Input Fields */}
        <View style={styles.inputsContainer}>
          <View style={styles.inputWrapper}>
            <ThemedInput
              autoCapitalize="none"
              autoComplete="password-new"
              error={passwordError}
              icon="lock-closed-outline"
              importantForAutofill="yes"
              placeholder={STRINGS.RESET_PASSWORD_NEW_PLACEHOLDER}
              returnKeyType="next"
              submitBehavior="submit"
              rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              rightIconAccessibilityLabel={
                showPassword ? STRINGS.HIDE_PASSWORD : STRINGS.SHOW_PASSWORD
              }
              secureTextEntry={!showPassword}
              textAlignVertical="center"
              textContentType="newPassword"
              value={password}
              testID="new-password-input"
              accessibilityLabel="New password"
              accessibilityHint={NEW_PASSWORD_ACCESSIBILITY_HINT}
              onBlur={handlePasswordBlur}
              onChangeText={handlePasswordChange}
              onRightIconPress={handleTogglePassword}
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
            />
          </View>

          <View style={styles.inputWrapper}>
            <ThemedInput
              ref={confirmPasswordRef}
              autoCapitalize="none"
              autoComplete="password-new"
              error={confirmPasswordError}
              icon="lock-closed-outline"
              importantForAutofill="yes"
              placeholder={STRINGS.RESET_PASSWORD_CONFIRM_PLACEHOLDER}
              returnKeyType="done"
              rightIcon={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
              rightIconAccessibilityLabel={
                showConfirmPassword ? STRINGS.HIDE_PASSWORD : STRINGS.SHOW_PASSWORD
              }
              secureTextEntry={!showConfirmPassword}
              textAlignVertical="center"
              textContentType="newPassword"
              value={confirmPassword}
              testID="confirm-password-input"
              accessibilityLabel="Confirm password"
              accessibilityHint="Re-enter your new password"
              onBlur={handleConfirmPasswordBlur}
              onChangeText={handleConfirmPasswordChange}
              onRightIconPress={handleToggleConfirmPassword}
              onSubmitEditing={() => void handleResetPassword()}
            />
          </View>

          <ThemedButton
            disabled={loading}
            loading={loading}
            fullWidth
            style={styles.button}
            title={STRINGS.RESET_PASSWORD_BUTTON}
            testID="reset-password-button"
            accessibilityLabel="Reset password"
            onPress={() => void handleResetPassword()}
          />
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: LAYOUT.SPACING.LARGE,
  },
  container: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    width: '100%',
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: LAYOUT.SPACING.XLARGE,
    marginTop: LAYOUT.SPACING.MEDIUM,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    width: '100%',
  },
  inputWrapper: {
    marginBottom: LAYOUT.SPACING.MEDIUM,
    width: '100%',
  },
  inputsContainer: {
    marginBottom: LAYOUT.SPACING.MEDIUM,
    maxWidth: 400,
    width: '90%',
  },
  loadingContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: LAYOUT.SPACING.XXLARGE,
  },
});
