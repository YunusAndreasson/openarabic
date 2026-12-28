/**
 * Hook Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - hook tests use renderHook
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useAuthForm } from '@/hooks/auth/useAuthForm';
import { PASSWORD_REQUIREMENTS } from '@/utils/authUtils';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import type { SupabaseClient, UserIdentity } from '@supabase/supabase-js';
import {
  createAuthErrorMock,
  createNetInfoStateMock,
  createSessionMock,
  createUserMock,
} from '@/__tests__/helpers/serviceMocks';

// Mock Supabase
jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      startAutoRefresh: jest.fn(),
      resetPasswordForEmail: jest.fn(),
    },
  },
}));

// Mock error handling utilities
jest.mock('@/utils/errorHandling', () => ({
  showSuccessToast: jest.fn(),
  handleError: jest.fn(),
}));

// Mock NetInfo — every auth submit runs a reachability pre-flight first. Without
// this the auto-mocked native module resolves `fetch()` to undefined, which is
// not a realistic offline signal, it just crashes the pre-flight.
const mockNetInfoFetch = jest.fn<() => Promise<{ isConnected: boolean | null }>>();
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: () => mockNetInfoFetch() },
}));

// Mock haptics
jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

// Mock analytics
jest.mock('@/services/analytics', () => ({
  analytics: {
    trackSignUp: jest.fn(async (..._args: unknown[]) => undefined),
    trackSignIn: jest.fn(async (..._args: unknown[]) => undefined),
    trackAuthFailed: jest.fn(async (..._args: unknown[]) => undefined),
  },
}));

jest.mock('@/services/metaEvents', () => ({
  metaEvents: { logSignUp: jest.fn() },
}));

/**
 * A real sign-up's user has an identity. Supabase answers an address that is
 * already registered (with confirmation on) with a user that has none.
 */
const emailIdentity = (userId: string): UserIdentity => ({
  id: userId,
  identity_id: `identity-${userId}`,
  user_id: userId,
  identity_data: {},
  provider: 'email',
  created_at: '2024-01-15T12:00:00Z',
  last_sign_in_at: '2024-01-15T12:00:00Z',
  updated_at: '2024-01-15T12:00:00Z',
});

/** Supabase's answer to a second email within a minute, as OPENARABIC-TN has it. */
const TOO_SOON = 'For security purposes, you can only request this after 41 seconds.';
const WAIT_41_SECONDS = 'We just sent you an email. Check your inbox, or try again in 41 seconds.';

describe('useAuthForm', () => {
  // Get references to mocked functions
  let mockRouterReplace: jest.Mock;
  let mockSignInWithPassword: jest.MockedFunction<SupabaseClient['auth']['signInWithPassword']>;
  let mockSignUp: jest.MockedFunction<SupabaseClient['auth']['signUp']>;
  let mockShowSuccessToast: jest.Mock;
  let mockHandleError: jest.Mock;
  let mockSuccessFeedback: jest.Mock;
  let mockAnalyticsTrackSignUp: jest.Mock<(...args: unknown[]) => Promise<void>>;
  let mockAnalyticsTrackSignIn: jest.Mock<(...args: unknown[]) => Promise<void>>;
  let mockAnalyticsTrackAuthFailed: jest.Mock<(...args: unknown[]) => Promise<void>>;
  let mockLogSignUp: jest.Mock;

  beforeEach(() => {
    // Get references to the mocked functions
    const router = require('expo-router');
    mockRouterReplace = router.router.replace as jest.Mock;

    const { supabase } = require('@/services/supabase');
    mockSignInWithPassword = supabase.auth.signInWithPassword as typeof mockSignInWithPassword;
    mockSignUp = supabase.auth.signUp as typeof mockSignUp;

    const errorHandling = require('@/utils/errorHandling');
    mockShowSuccessToast = errorHandling.showSuccessToast as jest.Mock;
    mockHandleError = errorHandling.handleError as jest.Mock;

    const haptics = require('@/utils/haptics');
    mockSuccessFeedback = haptics.successFeedback as jest.Mock;

    const analytics = require('@/services/analytics');
    mockAnalyticsTrackSignUp = analytics.analytics.trackSignUp;
    mockAnalyticsTrackSignIn = analytics.analytics.trackSignIn;
    mockAnalyticsTrackAuthFailed = analytics.analytics.trackAuthFailed;
    mockLogSignUp = require('@/services/metaEvents').metaEvents.logSignUp as jest.Mock;

    // Clear all mock calls and timers before each test
    jest.clearAllMocks();
    jest.useFakeTimers();

    // resetMocks empties the factory implementations; the hook chains on the
    // promise trackSignUp returns, so a bare undefined would throw there.
    mockAnalyticsTrackSignUp.mockResolvedValue(undefined);
    mockAnalyticsTrackSignIn.mockResolvedValue(undefined);
    mockAnalyticsTrackAuthFailed.mockResolvedValue(undefined);

    // Set default mock implementations
    const user = createUserMock({ id: '1', email: 'test@example.com' });
    mockSignInWithPassword.mockResolvedValue({
      data: { user, session: createSessionMock({ user, access_token: 'token' }) },
      error: null,
    });
    mockSignUp.mockResolvedValue({
      data: { user, session: null },
      error: null,
    });
    mockNetInfoFetch.mockResolvedValue(createNetInfoStateMock(true));
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test('validates email correctly', async () => {
    const { result } = await renderHook(() => useAuthForm());

    await act(() => {
      result.current.validateEmail('');
    });
    expect(result.current.emailError).toBe('Enter your email address');

    await act(() => {
      result.current.validateEmail('bad');
    });
    expect(result.current.emailError).toBe('Enter a valid email');

    await act(() => {
      result.current.validateEmail('good@example.com');
    });
    expect(result.current.emailError).toBe('');
  });

  test('validates password correctly', async () => {
    const { result } = await renderHook(() => useAuthForm());

    await act(() => {
      result.current.validatePassword('short');
    });
    expect(result.current.passwordError).toContain(`${PASSWORD_REQUIREMENTS.minLength}`);

    await act(() => {
      result.current.validatePassword('Password1');
    });
    expect(result.current.passwordError).toBe('');
  });

  test('calls supabase on sign in', async () => {
    const { result } = await renderHook(() => useAuthForm());

    await act(() => {
      result.current.setEmail('user@example.com');
      result.current.setPassword('Password1');
    });

    await act(async () => {
      await result.current.signInWithEmail();
    });

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'Password1',
    });
  });

  describe('signUpWithEmail', () => {
    describe('with immediate session (email confirmation disabled)', () => {
      beforeEach(() => {
        // Mock Supabase to return session immediately
        mockSignUp.mockResolvedValue({
          data: {
            user: createUserMock({
              id: 'user-123',
              email: 'newuser@example.com',
              identities: [emailIdentity('user-123')],
            }),
            session: createSessionMock({
              access_token: 'token-abc',
              user: createUserMock({ id: 'user-123' }),
            }),
          },
          error: null,
        });
      });

      test('skips the welcome toast', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('newuser@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockShowSuccessToast).not.toHaveBeenCalled();
      });

      test('triggers haptic feedback', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('newuser@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockSuccessFeedback).toHaveBeenCalledTimes(1);
      });

      test('navigates directly to the library', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('newuser@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockRouterReplace).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
      });

      test('tracks sign-up with the method only', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('newuser@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockAnalyticsTrackSignUp).toHaveBeenCalledWith('email');
      });

      test('calls supabase signUp with correct credentials', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('newuser@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockSignUp).toHaveBeenCalledWith({
          email: 'newuser@example.com',
          password: 'Password123',
        });
      });
    });

    describe('with email confirmation required (no immediate session)', () => {
      beforeEach(() => {
        // Mock Supabase to return user but NO session
        mockSignUp.mockResolvedValue({
          data: {
            user: createUserMock({
              id: 'user-456',
              email: 'confirmemail@example.com',
              identities: [emailIdentity('user-456')],
            }),
            session: null,
          },
          error: null,
        });
      });

      test('says where the confirmation went until the address is changed', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('confirmemail@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(result.current.confirmationSentTo).toBe('confirmemail@example.com');
        // The screen that replaces the form says it; a toast would only repeat it.
        expect(mockShowSuccessToast).not.toHaveBeenCalled();

        await act(() => result.current.changeEmailAddress());

        expect(result.current.confirmationSentTo).toBe('');
        expect(result.current.email).toBe('confirmemail@example.com');
      });

      test('does NOT navigate to library', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('confirmemail@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        // Fast-forward time to ensure navigation doesn't happen
        await act(() => {
          jest.advanceTimersByTime(2000);
        });

        expect(mockRouterReplace).not.toHaveBeenCalled();
      });

      test('still triggers haptic feedback', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('confirmemail@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockSuccessFeedback).toHaveBeenCalledTimes(1);
      });

      test('still tracks sign-up', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('confirmemail@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockAnalyticsTrackSignUp).toHaveBeenCalledWith('email');
        expect(mockLogSignUp).toHaveBeenCalledWith('email');
      });
    });

    // Supabase's stand-in for an address that already has an account: no
    // error, a user, no identities. Nothing was created, so nothing is a sign-up.
    describe('an address that is already registered', () => {
      beforeEach(() => {
        mockSignUp.mockResolvedValue({
          data: {
            user: createUserMock({ id: 'fake-user', identities: [] }),
            session: null,
          },
          error: null,
        });
      });

      test('is not a Sign Up, for Mixpanel or for Meta, but an Auth Failed', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('existing@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockAnalyticsTrackSignUp).not.toHaveBeenCalled();
        expect(mockLogSignUp).not.toHaveBeenCalled();
        expect(mockAnalyticsTrackAuthFailed).toHaveBeenCalledWith('email', 'user_already_exists');
      });
    });

    describe('error handling', () => {
      test('returns early if email is invalid', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('invalid-email');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        // Should not call Supabase
        expect(mockSignUp).not.toHaveBeenCalled();
        expect(result.current.emailError).toBe(STRINGS.ENTER_VALID_EMAIL);
      });

      test('returns early if password is too short', async () => {
        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('valid@example.com');
          result.current.setPassword('short');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        // Should not call Supabase
        expect(mockSignUp).not.toHaveBeenCalled();
        expect(result.current.passwordError).toContain(`${PASSWORD_REQUIREMENTS.minLength}`);
      });

      test('handles Supabase errors correctly', async () => {
        const errorMessage = 'User already exists';
        mockSignUp.mockResolvedValue({
          data: { user: null, session: null },
          error: createAuthErrorMock(errorMessage, 400),
        });

        const { result } = await renderHook(() => useAuthForm());

        await act(() => {
          result.current.setEmail('existing@example.com');
          result.current.setPassword('Password123');
        });

        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(mockHandleError).toHaveBeenCalledWith(
          expect.objectContaining({ message: errorMessage }),
          expect.objectContaining({
            showToast: false,
            analyticsEventName: 'Sign_Up_Error',
            sentrySeverity: 'error',
          }),
        );
        expect(result.current.passwordError).toBe(STRINGS.EMAIL_REGISTERED);
        expect(mockAnalyticsTrackAuthFailed).toHaveBeenCalledWith('email', 'unknown');
        expect(mockAnalyticsTrackSignUp).not.toHaveBeenCalled();
      });

      // The learner had just been sent the link and pressed Create account
      // again; "Too many attempts" did not say that, or for how long.
      test('a second try within a minute points to the email and says how long to wait', async () => {
        mockSignUp.mockResolvedValue({
          data: { user: null, session: null },
          error: createAuthErrorMock(TOO_SOON, 429),
        });

        const { result } = await renderHook(() => useAuthForm());
        await act(() => {
          result.current.setEmail('new@example.com');
          result.current.setPassword('Password123');
        });
        await act(async () => {
          await result.current.signUpWithEmail();
        });

        expect(result.current.passwordError).toBe(WAIT_41_SECONDS);
      });
    });
  });

  describe('network pre-flight', () => {
    const submitSignIn = async () => {
      const { result } = await renderHook(() => useAuthForm());
      await act(() => {
        result.current.setEmail('user@example.com');
        result.current.setPassword('Password1');
      });
      await act(async () => {
        await result.current.signInWithEmail();
      });
      return result;
    };

    test('blocks the request when definitively offline', async () => {
      mockNetInfoFetch.mockResolvedValue(createNetInfoStateMock(false));

      const result = await submitSignIn();

      expect(mockSignInWithPassword).not.toHaveBeenCalled();
      expect(result.current.passwordError).toBe(STRINGS.NO_INTERNET_CONNECTION);
      expect(mockAnalyticsTrackAuthFailed).toHaveBeenCalledWith('email', 'offline');
    });

    // The pre-flight exists only to turn a guaranteed hang into a fast error.
    // It must never be the reason a sign-in that would have worked doesn't.
    test('proceeds when connectivity is UNKNOWN (isConnected null)', async () => {
      mockNetInfoFetch.mockResolvedValue({ isConnected: null });

      const result = await submitSignIn();

      expect(mockSignInWithPassword).toHaveBeenCalled();
      expect(result.current.passwordError).toBe('');
    });

    test('proceeds when the connectivity probe itself fails', async () => {
      // Regression: the probe was awaited OUTSIDE signInWithEmail's try block,
      // so a rejection here escaped the whole function — the button did nothing
      // at all and sign-in was impossible. Strictly worse than the hang the
      // pre-flight prevents.
      mockNetInfoFetch.mockRejectedValue(new Error('NetInfo unavailable'));

      const result = await submitSignIn();

      expect(mockSignInWithPassword).toHaveBeenCalled();
      expect(result.current.passwordError).toBe('');
    });
  });

  describe('resetPassword', () => {
    test.each([
      ['a second email within a minute', TOO_SOON, WAIT_41_SECONDS],
      ['any other refusal', 'email rate limit exceeded', STRINGS.RESET_PASSWORD_ERROR],
    ])('%s is reported once, with its own message', async (_label, message, toastMessage) => {
      const { supabase } = require('@/services/supabase');
      const error = createAuthErrorMock(message, 429);
      jest.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({ data: null, error });

      const { result } = await renderHook(() => useAuthForm());
      await act(() => {
        result.current.setEmail('user@example.com');
      });
      await act(async () => {
        await result.current.resetPassword();
      });

      expect(mockHandleError).toHaveBeenCalledTimes(1);
      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ toastMessage, sentryTags: { location: 'password_reset' } }),
      );
      expect(mockShowSuccessToast).not.toHaveBeenCalled();
    });

    test('confirms the email was sent even if the form has gone by then', async () => {
      const { supabase } = require('@/services/supabase');
      let resolveReset: ((value: { data: object; error: null }) => void) | undefined;
      jest.mocked(supabase.auth.resetPasswordForEmail).mockImplementation(
        () =>
          new Promise(resolve => {
            resolveReset = resolve;
          }),
      );

      const { result, unmount } = await renderHook(() => useAuthForm());
      await act(() => {
        result.current.setEmail('user@example.com');
      });

      let pending: Promise<void> | undefined;
      await act(async () => {
        pending = result.current.resetPassword();
        await Promise.resolve();
      });
      await waitFor(() => {
        expect(resolveReset).toBeDefined();
      });

      await unmount();
      await act(async () => {
        resolveReset?.({ data: {}, error: null });
        await pending;
      });

      expect(mockShowSuccessToast).toHaveBeenCalledWith(STRINGS.RESET_PASSWORD_EMAIL_SENT, 5000);
    });
  });

  describe('a form dismissed during the pre-flight', () => {
    test('sends no request at all', async () => {
      let resolveProbe: ((value: { isConnected: boolean }) => void) | undefined;
      mockNetInfoFetch.mockImplementation(
        () =>
          new Promise(resolve => {
            resolveProbe = resolve;
          }),
      );

      const { result, unmount } = await renderHook(() => useAuthForm());
      await act(() => {
        result.current.setEmail('new@example.com');
        result.current.setPassword('Password123');
      });

      let pending: Promise<void> | undefined;
      await act(() => {
        pending = result.current.signUpWithEmail();
      });
      await waitFor(() => {
        expect(resolveProbe).toBeDefined();
      });

      // Creating an account, signing in and sending an email are not state
      // updates: none may go out once the learner has left the form.
      await unmount();
      await act(async () => {
        resolveProbe?.({ isConnected: true });
        await pending;
      });

      expect(mockSignUp).not.toHaveBeenCalled();
    });
  });

  describe('signInWithEmail', () => {
    test('navigates to library on successful sign in', async () => {
      const { result } = await renderHook(() => useAuthForm());

      await act(() => {
        result.current.setEmail('user@example.com');
        result.current.setPassword('Password1');
      });

      await act(async () => {
        await result.current.signInWithEmail();
      });

      expect(mockRouterReplace).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
    });

    test('tracks analytics on successful sign in', async () => {
      const { result } = await renderHook(() => useAuthForm());

      await act(() => {
        result.current.setEmail('user@example.com');
        result.current.setPassword('Password1');
      });

      await act(async () => {
        await result.current.signInWithEmail();
      });

      await waitFor(() => {
        expect(mockAnalyticsTrackSignIn).toHaveBeenCalledWith('email');
      });
    });

    test('triggers haptic feedback on successful sign in', async () => {
      const { result } = await renderHook(() => useAuthForm());

      await act(() => {
        result.current.setEmail('user@example.com');
        result.current.setPassword('Password1');
      });

      await act(async () => {
        await result.current.signInWithEmail();
      });

      expect(mockSuccessFeedback).toHaveBeenCalledTimes(1);
    });

    test("a refused sign-in is an Auth Failed with Supabase's code, not its message", async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: Object.assign(createAuthErrorMock('Invalid login credentials', 400), {
          code: 'invalid_credentials',
        }),
      });
      const { result } = await renderHook(() => useAuthForm());

      await act(() => {
        result.current.setEmail('user@example.com');
        result.current.setPassword('Password1');
      });

      await act(async () => {
        await result.current.signInWithEmail();
      });

      expect(result.current.passwordError).toBe(STRINGS.CHECK_CREDENTIALS);
      expect(mockAnalyticsTrackAuthFailed).toHaveBeenCalledWith('email', 'invalid_credentials');
      expect(mockAnalyticsTrackSignIn).not.toHaveBeenCalled();
    });
  });
});
