import { trackReaderAccount, type StartReaderAuth } from '@/services/readerSaveAuth';
import * as Sentry from '@sentry/react-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useMountSafety } from '@/hooks/common/useMountSafety';
import { analytics } from '@/services/analytics';
import { metaEvents } from '@/services/metaEvents';
import { supabase } from '@/services/supabase';
import { getAnalyticsErrorCode, getEmailError, getPasswordError } from '@/utils/authUtils';
import { handleError, showSuccessToast } from '@/utils/errorHandling';
import { successFeedback } from '@/utils/haptics';
import { isKnownOffline } from '@/utils/network';

export interface UseAuthFormReturn {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  loading: boolean;
  /** The address a confirmation link went to; the account waits on it. */
  confirmationSentTo: string;
  /** Back to the form, the typed address still in it. */
  changeEmailAddress: () => void;
  emailError: string;
  passwordError: string;
  validateEmail: (email: string) => boolean;
  validatePassword: (password: string) => boolean;
  signInWithEmail: () => Promise<void>;
  signUpWithEmail: () => Promise<void>;
  resetPassword: () => Promise<void>;
}

/** How a request that THREW is reported; a resolved `{ error }` is the request's own to handle. */
interface AuthRequestFailure {
  toastMessage: string;
  analyticsEventName: string;
  /** A sign-in or sign-up, whose failures are counted as `Auth Failed` (a reset email is neither). */
  isAuthAttempt?: boolean;
}

/** The method every request in this form signs in with. */
const EMAIL_METHOD = 'email';

/**
 * Hook handling authentication form logic
 */
export function useAuthForm(
  returnToReader = false,
  startAttempt?: StartReaderAuth,
): UseAuthFormReturn {
  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState('');

  // Validation state
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const isMountedRef = useMountSafety();

  const changeEmailAddress = () => setConfirmationSentTo('');

  const validateEmail = useCallback((value: string) => {
    const error = getEmailError(value);
    setEmailError(error);
    return !error;
  }, []);

  const validatePassword = useCallback((value: string) => {
    const error = getPasswordError(value);
    setPasswordError(error);
    return !error;
  }, []);

  /**
   * One auth request, start to finish: the offline pre-flight, the loading
   * state, and the report if it throws.
   *
   * supabase-js has no built-in timeout: a signIn/signUp/resetPassword call made
   * while offline hangs indefinitely on the fetch rather than rejecting, leaving
   * the button stuck in a loading state with no way to recover short of leaving
   * the screen. Checking reachability first fails fast with a visible error
   * instead. It is a courtesy pre-flight, never a gate: `isKnownOffline` only
   * answers true for a definite `isConnected === false` and fails open when the
   * probe itself does — see its comment for the two ways a stricter check made
   * sign-in impossible.
   */
  const runAuthRequest = useCallback(
    async (request: () => Promise<void>, failure: AuthRequestFailure): Promise<void> => {
      if (await isKnownOffline()) {
        if (failure.isAuthAttempt) void analytics.trackAuthFailed(EMAIL_METHOD, 'offline');
        setPasswordError(STRINGS.NO_INTERNET_CONNECTION);
        void handleError(new Error('No network connection available'), {
          toastMessage: STRINGS.NO_INTERNET_CONNECTION,
          analyticsEventName: 'Auth_No_Network',
          captureSentry: false,
          trackAnalytics: false,
          showToast: false,
        });
        return;
      }

      // The one mount check left in this hook, because what follows is not a
      // state update: it creates an account, signs in (and navigates), or
      // sends an email. A form dismissed during the pre-flight sends nothing.
      if (!isMountedRef.current) return;
      setLoading(true);

      try {
        await request();
      } catch (err) {
        if (failure.isAuthAttempt) {
          void analytics.trackAuthFailed(EMAIL_METHOD, getAnalyticsErrorCode(err) ?? 'unknown');
        }
        if (failure.isAuthAttempt) setPasswordError(failure.toastMessage);
        void handleError(err, {
          toastMessage: failure.toastMessage,
          showToast: !failure.isAuthAttempt,
          analyticsEventName: failure.analyticsEventName,
          sentrySeverity: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [isMountedRef],
  );

  const signInWithEmail = useCallback(async () => {
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    if (!isEmailValid || !isPasswordValid) return;

    await runAuthRequest(
      async () => {
        const attempt = await startAttempt?.('password');
        if (startAttempt && !attempt) return;
        const request = () =>
          supabase.auth.signInWithPassword({
            email,
            password,
          });

        const { error } = await (attempt
          ? attempt.exchange({ email, password }, request).catch((cause: unknown) => {
              attempt.end('failed', 'password');
              throw cause;
            })
          : request());
        if (error) {
          attempt?.end('failed', 'password');
          void analytics.trackAuthFailed(EMAIL_METHOD, getAnalyticsErrorCode(error) ?? 'unknown');
          setPasswordError(
            error.code === 'invalid_credentials'
              ? STRINGS.CHECK_CREDENTIALS
              : error.code === 'email_not_confirmed'
                ? STRINGS.CHECK_EMAIL_CONFIRMATION
                : error.status === 429
                  ? STRINGS.AUTH_RATE_LIMIT
                  : STRINGS.SIGN_IN_FAILED + '. ' + STRINGS.PLEASE_TRY_AGAIN,
          );
          void handleError(error, {
            showToast: false,
            analyticsEventName: 'Sign_In_Error',
            sentrySeverity: 'error',
          });
          return;
        }

        await trackReaderAccount(EMAIL_METHOD, false, attempt);
        successFeedback();
        if (!returnToReader) router.replace(ROUTE_PATHS.EXPLORE_TAB);
      },
      {
        toastMessage: `${STRINGS.SIGN_IN_FAILED}. ${STRINGS.PLEASE_TRY_AGAIN}`,
        analyticsEventName: 'Sign_In_Error',
        isAuthAttempt: true,
      },
    );
  }, [
    email,
    password,
    validateEmail,
    validatePassword,
    runAuthRequest,
    returnToReader,
    startAttempt,
  ]);

  const signUpWithEmail = useCallback(async () => {
    const isEmailValid = validateEmail(email);
    const isPasswordValid = validatePassword(password);
    if (!isEmailValid || !isPasswordValid) {
      return;
    }

    await runAuthRequest(
      async () => {
        const attempt = await startAttempt?.('password');
        if (startAttempt && !attempt) return;
        const request = () => supabase.auth.signUp({ email, password });
        const { data, error } = await (attempt
          ? attempt.exchange({ email, password }, request)
          : request());
        if (error) {
          void analytics.trackAuthFailed(EMAIL_METHOD, getAnalyticsErrorCode(error) ?? 'unknown');
          attempt?.end('failed', 'password');
          // "User already registered" is expected user behavior, not a system error
          const isAlreadyRegistered =
            error.code === 'user_already_exists' ||
            /already registered|already exists/i.test(error.message);
          setPasswordError(
            isAlreadyRegistered
              ? STRINGS.EMAIL_REGISTERED
              : error.code === 'weak_password'
                ? STRINGS.WEAK_PASSWORD
                : error.status === 429
                  ? STRINGS.AUTH_RATE_LIMIT
                  : STRINGS.ACCOUNT_CREATION_FAILED + '. ' + STRINGS.PLEASE_TRY_AGAIN,
          );
          void handleError(error, {
            showToast: false,
            analyticsEventName: 'Sign_Up_Error',
            captureSentry: !isAlreadyRegistered,
            sentrySeverity: 'error',
          });
          return;
        }

        // Check if email confirmation is disabled (session created immediately)
        const hasImmediateSession = !!data.session;

        successFeedback();

        // If session exists, user is auto-confirmed and can be logged in
        if (hasImmediateSession) {
          if (!returnToReader) router.replace(ROUTE_PATHS.EXPLORE_TAB);
        } else {
          // Email confirmation required: the form gives way to a screen that
          // says where the link went.
          setConfirmationSentTo(email);
        }

        // Sign Up only for an account that was made. With email confirmation on,
        // Supabase answers an address that is already registered with a stand-in
        // user that has no identities, and no error, so that nobody can probe
        // which addresses have accounts. Fire-and-forget: analytics never
        // blocks the UX.
        if (data.user?.identities?.length) {
          trackReaderAccount(EMAIL_METHOD, true, attempt).catch(() => {
            // Silent failure for analytics
          });
          metaEvents.logSignUp(EMAIL_METHOD);
        } else if (data.user) {
          void analytics.trackAuthFailed(EMAIL_METHOD, 'user_already_exists');
        }
      },
      {
        toastMessage: `${STRINGS.ACCOUNT_CREATION_FAILED}. ${STRINGS.PLEASE_TRY_AGAIN}`,
        analyticsEventName: 'Sign_Up_Error',
        isAuthAttempt: true,
      },
    );
  }, [
    email,
    password,
    validateEmail,
    validatePassword,
    runAuthRequest,
    returnToReader,
    startAttempt,
  ]);

  const resetPassword = useCallback(async (): Promise<void> => {
    const isEmailValid = validateEmail(email);
    if (!isEmailValid) {
      return;
    }

    await runAuthRequest(
      async () => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: 'open-arabic://reset-password',
        });

        if (error) {
          // Supabase rate limiting is expected user behavior (spamming reset button), not a system error
          const isRateLimit = error.message.includes('you can only request this after');
          if (!isRateLimit) {
            Sentry.captureException(error, {
              tags: { location: 'password_reset' },
              level: 'warning',
            });
          }
          void handleError(error, {
            toastMessage: isRateLimit ? STRINGS.AUTH_RATE_LIMIT : STRINGS.RESET_PASSWORD_ERROR,
            analyticsEventName: 'Password_Reset_Error',
            captureSentry: false, // Already handled above or skipped for rate limits
            sentrySeverity: 'warning',
          });
          return;
        }

        // No mount check: the email has been sent, and saying so must not
        // depend on the form still being on screen. Long-lasting (5 s).
        showSuccessToast(STRINGS.RESET_PASSWORD_EMAIL_SENT, 5000);
      },
      {
        toastMessage: STRINGS.RESET_PASSWORD_ERROR,
        analyticsEventName: 'Password_Reset_Error',
      },
    );
  }, [email, validateEmail, runAuthRequest]);

  return {
    email,
    setEmail,
    password,
    setPassword,
    loading,
    confirmationSentTo,
    changeEmailAddress,
    emailError,
    passwordError,
    validateEmail,
    validatePassword,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
  };
}
