/**
 * Modern Jest 29+ test for errorHandling utility
 * Tests critical error handling infrastructure used throughout the app
 */

import { describe, expect, jest, test, beforeEach } from '@jest/globals';

import {
  setGlobalToastHandler,
  showSuccessToast,
  handleError,
  isDroppedSentryEvent,
  sentryReportingOptions,
  sanitizeSentryEvent,
  toError,
} from '@/utils/errorHandling';
import { STRINGS } from '@/constants/strings';
import { ToastType } from '@/types/enums';

// Mock dependencies
jest.mock('@sentry/react-native');
jest.mock('@/services/analytics');

const Sentry = require('@sentry/react-native');
const { analytics } = require('@/services/analytics');

describe('errorHandling utility', () => {
  let mockToastHandler: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset global toast handler
    mockToastHandler = jest.fn();
    setGlobalToastHandler(mockToastHandler);

    // Mock Sentry
    jest.mocked(Sentry.withScope).mockImplementation((callback: (scope: any) => void) => {
      const mockScope = {
        setLevel: jest.fn(),
        setTag: jest.fn(),
        setExtra: jest.fn(),
      };
      callback(mockScope);
    });
    jest.mocked(Sentry.captureException).mockImplementation(() => 'event-id');

    // Mock analytics
    jest.mocked(analytics.trackError).mockResolvedValue(undefined);
  });

  describe('setGlobalToastHandler', () => {
    test('sets global toast handler', () => {
      const handler = jest.fn();
      setGlobalToastHandler(handler);

      showSuccessToast('Test message');

      expect(handler).toHaveBeenCalledWith('Test message', expect.any(Number), ToastType.SUCCESS);
    });

    test('replaces existing toast handler', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      setGlobalToastHandler(handler1);
      setGlobalToastHandler(handler2);

      showSuccessToast('Test');

      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });
  });

  describe('showSuccessToast', () => {
    test('shows success toast with default duration', () => {
      showSuccessToast('Success message');

      expect(mockToastHandler).toHaveBeenCalledWith(
        'Success message',
        expect.any(Number),
        ToastType.SUCCESS,
      );
    });

    test('shows success toast with custom duration', () => {
      showSuccessToast('Success message', 5000);

      expect(mockToastHandler).toHaveBeenCalledWith('Success message', 5000, ToastType.SUCCESS);
    });

    test('does not throw if toast handler not set', () => {
      setGlobalToastHandler(null as any);

      expect(() => {
        showSuccessToast('Test');
      }).not.toThrow();
    });
  });

  describe('handleError - Basic Functionality', () => {
    test('handles Error object', async () => {
      const error = new Error('Test error');

      await handleError(error);

      expect(Sentry.captureException).toHaveBeenCalled();
      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', { errorName: 'Error' });
      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.ERROR,
      );
    });

    test('handles string error', async () => {
      await handleError('String error');

      expect(Sentry.captureException).toHaveBeenCalled();
      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', { errorName: 'Error' });
      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.ERROR,
      );
    });
  });

  describe('handleError - Toast Options', () => {
    test('disables toast when showToast is false', async () => {
      await handleError(new Error('Test'), { showToast: false });

      expect(mockToastHandler).not.toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalled(); // Still captures in Sentry
    });

    test('uses custom toast message', async () => {
      await handleError(new Error('Technical error'), {
        toastMessage: 'User-friendly message',
      });

      expect(mockToastHandler).toHaveBeenCalledWith(
        'User-friendly message',
        undefined,
        ToastType.ERROR,
      );
    });

    test('uses custom toast duration', async () => {
      await handleError(new Error('Test'), {
        toastDuration: 5000,
      });

      expect(mockToastHandler).toHaveBeenCalledWith(STRINGS.ACTION_FAILED, 5000, ToastType.ERROR);
    });

    test('uses custom toast type', async () => {
      await handleError(new Error('Test'), {
        toastType: ToastType.INFO,
      });

      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.INFO,
      );
    });
  });

  describe('handleError - Sentry Options', () => {
    test('disables Sentry capture when captureSentry is false', async () => {
      await handleError(new Error('Test'), { captureSentry: false });

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(analytics.trackError).toHaveBeenCalled(); // Still tracks in analytics
    });

    test('sets Sentry severity level', async () => {
      await handleError(new Error('Test'), {
        sentrySeverity: 'warning',
      });

      expect(Sentry.withScope).toHaveBeenCalled();
      // Verify setLevel was called within the scope
      const scopeCallback = jest.mocked(Sentry.withScope).mock.calls[0][0];
      const mockScope = {
        setLevel: jest.fn(),
        setTag: jest.fn(),
        setExtra: jest.fn(),
      };
      scopeCallback(mockScope);
      expect(mockScope.setLevel).toHaveBeenCalledWith('warning');
    });

    test('sets Sentry tags', async () => {
      await handleError(new Error('Test'), {
        sentryTags: { location: 'auth', action: 'login' },
      });

      const scopeCallback = jest.mocked(Sentry.withScope).mock.calls[0][0];
      const mockScope = {
        setLevel: jest.fn(),
        setTag: jest.fn(),
        setExtra: jest.fn(),
      };
      scopeCallback(mockScope);
      expect(mockScope.setTag).toHaveBeenCalledWith('location', 'auth');
      expect(mockScope.setTag).toHaveBeenCalledWith('action', 'login');
    });

    test('sets Sentry extra context', async () => {
      await handleError(new Error('Test'), {
        sentryExtra: { userId: 'user-123', attemptCount: 3 },
      });

      const scopeCallback = jest.mocked(Sentry.withScope).mock.calls[0][0];
      const mockScope = {
        setLevel: jest.fn(),
        setTag: jest.fn(),
        setExtra: jest.fn(),
      };
      scopeCallback(mockScope);
      expect(mockScope.setExtra).toHaveBeenCalledWith('userId', 'user-123');
      expect(mockScope.setExtra).toHaveBeenCalledWith('attemptCount', 3);
    });

    // OPENARABIC-TA: supabase-js's AuthWeakPasswordError, at sign-up. The form
    // says why under the field; Auth Failed counts it by its code.
    test('keeps a password Supabase refused as weak out of Sentry, and still says why', async () => {
      const weak = Object.assign(
        new Error('Password is known to be weak and easy to guess, please choose a different one.'),
        { name: 'AuthWeakPasswordError', code: 'weak_password', status: 422, reasons: ['pwned'] },
      );

      await handleError(weak, { toastMessage: 'Account creation failed. ' + weak.message });

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(mockToastHandler).toHaveBeenCalledWith(
        'Account creation failed. ' + weak.message,
        undefined,
        ToastType.ERROR,
      );
    });

    test('asking for a second email within a minute stays out of Sentry; the project out of emails does not', async () => {
      const refusal = (message: string) =>
        Object.assign(new Error(message), {
          name: 'AuthApiError',
          status: 429,
          code: 'over_email_send_rate_limit',
        });

      await handleError(
        refusal('For security purposes, you can only request this after 41 seconds.'),
      );
      expect(Sentry.captureException).not.toHaveBeenCalled();

      await handleError(refusal('email rate limit exceeded'));
      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    });

    test('handles Sentry failure gracefully', async () => {
      jest.mocked(Sentry.captureException).mockImplementation(() => {
        throw new Error('Sentry failed');
      });

      // Should not throw despite Sentry failure
      await expect(handleError(new Error('Test'))).resolves.not.toThrow();

      // Should still attempt analytics and toast
      expect(analytics.trackError).toHaveBeenCalled();
      expect(mockToastHandler).toHaveBeenCalled();
    });
  });

  describe('handleError - Analytics Options', () => {
    test('disables analytics when trackAnalytics is false', async () => {
      await handleError(new Error('Test'), { trackAnalytics: false });

      expect(analytics.trackError).not.toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalled(); // Still captures in Sentry
    });

    test('uses custom analytics event name', async () => {
      await handleError(new Error('Test'), {
        analyticsEventName: 'Login Failed',
      });

      expect(analytics.trackError).toHaveBeenCalledWith('Login Failed', expect.any(Object));
    });

    test('includes additional analytics properties', async () => {
      await handleError(new Error('Test'), {
        analyticsProperties: {
          screen: 'login',
          attemptNumber: 3,
          hasNetwork: true,
        },
      });

      expect(analytics.trackError).toHaveBeenCalledWith(
        'Error Occurred',
        expect.objectContaining({
          screen: 'login',
          attemptNumber: 3,
          hasNetwork: true,
        }),
      );
    });

    // Free text never reaches Mixpanel: a message or a stack can hold what the
    // learner typed or studied. Sentry gets the whole error.
    test('sends the error name and never the message or the stack', async () => {
      const error = new Error('Test error with someone@example.com');
      error.name = 'CustomError';

      await handleError(error);

      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', {
        errorName: 'CustomError',
      });
    });

    test("sends the error's machine code: its own code, else its HTTP status", async () => {
      await handleError(Object.assign(new Error('Invalid login'), { code: 'invalid_credentials' }));
      await handleError(Object.assign(new Error('Server error'), { status: 503 }));
      await handleError({ message: 'Row not found', code: 'PGRST116' });

      const properties = jest
        .mocked(analytics.trackError)
        .mock.calls.map((call: unknown[]) => call[1]);
      expect(properties).toEqual([
        { errorName: 'Error', errorCode: 'invalid_credentials' },
        { errorName: 'Error', errorCode: '503' },
        { errorName: 'Error', errorCode: 'PGRST116' },
      ]);
    });

    test('handles analytics failure gracefully', async () => {
      jest.mocked(analytics.trackError).mockRejectedValue(new Error('Analytics failed'));

      // Should not throw despite analytics failure
      await expect(handleError(new Error('Test'))).resolves.not.toThrow();

      // Should still attempt Sentry and toast
      expect(Sentry.captureException).toHaveBeenCalled();
      expect(mockToastHandler).toHaveBeenCalled();
    });
  });

  describe('handleError - Combined Options', () => {
    // `ToastType.WARNING` used to stand here. It does not exist — the union is
    // ERROR/IMPORTANT/INFO/SUCCESS — so the assertion was really `toBe(undefined)`
    // and passed only because the old `{ ...DEFAULT_OPTIONS, ...options }` spread
    // copied the undefined over the ERROR default. `__tests__` is outside
    // tsconfig, so the compiler never objected. Now that absence and explicit
    // undefined mean the same thing, this asserts a real override.
    test('respects all options together', async () => {
      await handleError(new Error('Test'), {
        showToast: true,
        toastMessage: 'Custom message',
        toastDuration: 3000,
        toastType: ToastType.INFO,
        trackAnalytics: true,
        analyticsEventName: 'Custom Event',
        analyticsProperties: { prop: 'value' },
        captureSentry: true,
        sentrySeverity: 'warning',
        sentryTags: { tag: 'value' },
        sentryExtra: { extra: 'data' },
      });

      expect(mockToastHandler).toHaveBeenCalledWith('Custom message', 3000, ToastType.INFO);
      expect(analytics.trackError).toHaveBeenCalledWith(
        'Custom Event',
        expect.objectContaining({ prop: 'value' }),
      );
      expect(Sentry.captureException).toHaveBeenCalled();
    });

    test('disables everything when all flags are false', async () => {
      await handleError(new Error('Test'), {
        showToast: false,
        trackAnalytics: false,
        captureSentry: false,
      });

      expect(mockToastHandler).not.toHaveBeenCalled();
      expect(analytics.trackError).not.toHaveBeenCalled();
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });

  describe('handleError - Error Handling Edge Cases', () => {
    test('handles error without message', async () => {
      const error = new Error();

      await handleError(error);

      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.ERROR,
      );
      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', { errorName: 'Error' });
    });

    test('handles error without stack', async () => {
      const error = new Error('Test');
      delete error.stack;

      await handleError(error);

      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', { errorName: 'Error' });
    });

    test('handles empty string error', async () => {
      await handleError('');

      expect(Sentry.captureException).toHaveBeenCalled();
      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.ERROR,
      );
    });

    test('handles error when toast handler not set', async () => {
      setGlobalToastHandler(null as any);

      await expect(handleError(new Error('Test'))).resolves.not.toThrow();

      // Should still attempt Sentry and analytics
      expect(Sentry.captureException).toHaveBeenCalled();
      expect(analytics.trackError).toHaveBeenCalled();
    });
  });

  describe('handleError - Default Options', () => {
    test('uses default options when none provided', async () => {
      await handleError(new Error('Test'));

      // All features enabled by default
      expect(mockToastHandler).toHaveBeenCalled();
      expect(analytics.trackError).toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalled();

      // Default toast type is ERROR
      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.ACTION_FAILED,
        undefined,
        ToastType.ERROR,
      );
    });

    test('default analytics event name is "Error Occurred"', async () => {
      await handleError(new Error('Test'));

      expect(analytics.trackError).toHaveBeenCalledWith('Error Occurred', expect.any(Object));
    });

    test('errors go to trackError, never to the product-event track()', async () => {
      // `analytics.track` is typed to `AnalyticsEventName`, so an error name
      // could not be passed to it even if this routing regressed — but the
      // split only holds if handleError actually uses the other door.
      await handleError(new Error('Test'), { analyticsEventName: 'Password_Reset_Error' });

      expect(analytics.trackError).toHaveBeenCalledWith('Password_Reset_Error', expect.any(Object));
      expect(analytics.track).not.toHaveBeenCalled();
    });

    test('default Sentry severity is "error"', async () => {
      await handleError(new Error('Test'));

      const scopeCallback = jest.mocked(Sentry.withScope).mock.calls[0][0];
      const mockScope = {
        setLevel: jest.fn(),
        setTag: jest.fn(),
        setExtra: jest.fn(),
      };
      scopeCallback(mockScope);
      expect(mockScope.setLevel).toHaveBeenCalledWith('error');
    });
  });

  describe('handleError - Async Behavior', () => {
    test('returns a promise', () => {
      const result = handleError(new Error('Test'));
      expect(result).toBeInstanceOf(Promise);
    });

    test('waits for analytics to complete', async () => {
      let analyticsResolved = false;
      jest.mocked(analytics.trackError).mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        analyticsResolved = true;
      });

      await handleError(new Error('Test'));

      expect(analyticsResolved).toBeTruthy();
    });
  });

  // Regression: a thrown non-Error used to be stringified into the message.
  // `String(obj)` produced the Sentry title "Error: [object Object]", and
  // JSON.stringify-ing a rejected query's payload produced a ~100KB title made of
  // article JSON — which Sentry grouped per-payload, opening a new issue each time.
  describe('toError - non-Error normalisation', () => {
    test('removes serialized row bodies before truncating and caps real Errors', () => {
      const body = JSON.stringify([{ article: 'private row', words: ['word'] }]);
      for (const value of [body, new Error(body), { message: body }]) {
        expect(toError(value).message).not.toContain('private row');
      }
      expect(toError({ article_id: 1, message: 'private row' }).message).not.toContain(
        'private row',
      );
      expect(toError(new Error('x'.repeat(900))).message).toHaveLength(200);
    });

    test('beforeSend sanitizes direct events, nested exceptions, bogus frames and SDK extras', () => {
      const body = JSON.stringify([{ article: 'private row' }]);
      const event = {
        request: { url: '/private row' },
        breadcrumbs: [
          { category: 'http', data: { url: '/private row' } },
          { category: 'console', message: body },
          {
            category: 'fetch',
            type: 'http',
            data: { method: 'GET', status_code: 503, url: '/private row' },
          },
          { category: 'voice', message: 'ready' },
        ],
        message: 'x'.repeat(500),
        logentry: { message: body, params: [body] },
        exception: {
          values: [
            {
              value: body,
              stacktrace: { frames: [{ filename: body }, { filename: 'index.android.bundle' }] },
            },
          ],
        },
        extra: { __serialized__: { rows: [body] }, response: body, attemptCount: 2 },
      };
      sanitizeSentryEvent(event);
      expect(event.breadcrumbs).toEqual([
        { category: 'fetch', type: 'http', data: { method: 'GET', status_code: 503 } },
        { category: 'voice', message: 'ready' },
      ]);
      expect(event.message).toHaveLength(200);
      expect(JSON.stringify(event)).not.toContain('private row');
      expect(event.extra).toEqual({ attemptCount: 2 });
      expect(event.exception.values[0]?.stacktrace.frames).toEqual([
        { filename: 'index.android.bundle' },
      ]);
    });

    test('returns an Error unchanged', () => {
      const original = new Error('boom');
      expect(toError(original)).toBe(original);
    });

    test('treats a string as a deliberate message', () => {
      expect(toError('something failed').message).toBe('something failed');
    });

    test('uses a message property when present (Supabase-style errors)', () => {
      expect(toError({ message: 'JWT expired', code: '401' }).message).toBe('JWT expired');
    });

    test('describes a thrown array by shape, never its contents', () => {
      const articles = [
        { id: 577, title: 'Public Preaching', summary: 'x'.repeat(500) },
        { id: 576, title: 'Stories of Prophetic Judgments', summary: 'y'.repeat(500) },
      ];

      const { message } = toError(articles);

      expect(message).toBe('Non-Error thrown: Array(2)');
      expect(message).not.toContain('Public Preaching');
    });

    test('describes a thrown plain object instead of "[object Object]"', () => {
      expect(toError({ status: 500 }).message).toBe('Non-Error thrown: Object');
      expect(toError({}).message).not.toContain('[object Object]');
    });

    test('handles null and undefined distinctly', () => {
      expect(toError(null).message).toBe('Non-Error thrown: null');
      expect(toError(undefined).message).toBe('Non-Error thrown: undefined');
    });

    test('bounds an over-long message so a payload can never become the title', () => {
      expect(toError('x'.repeat(5000)).message).toHaveLength(200);
      expect(toError({ message: 'y'.repeat(5000) }).message).toHaveLength(200);
    });

    test('handleError normalises a thrown object before reporting it', async () => {
      await handleError({ unexpected: 'shape' }, { showToast: false });

      expect(Sentry.captureException).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Non-Error thrown: Object' }),
      );
    });
  });

  // An explicitly-undefined option means "I have no opinion", not "off". Object
  // spread cannot express that — `{ ...DEFAULT_OPTIONS, ...options }` copies the
  // key regardless of value — so a caller forwarding an optional flag would
  // silently disable the very thing the default turns on. Every failure here is
  // invisible at runtime, which is why it is pinned.
  describe('option defaults vs explicit undefined', () => {
    test('an undefined showToast still shows the toast', async () => {
      await handleError(new Error('boom'), { showToast: undefined });

      expect(mockToastHandler).toHaveBeenCalled();
    });

    test('an undefined sentrySeverity still reports at error level', async () => {
      const setLevel = jest.fn();
      jest.mocked(Sentry.withScope).mockImplementation((callback: (scope: any) => void) => {
        callback({ setLevel, setTag: jest.fn(), setExtra: jest.fn() });
      });

      await handleError(new Error('boom'), { showToast: false, sentrySeverity: undefined });

      expect(setLevel).toHaveBeenCalledWith('error');
    });

    test('an undefined trackAnalytics still tracks', async () => {
      await handleError(new Error('boom'), { showToast: false, trackAnalytics: undefined });

      expect(analytics.trackError).toHaveBeenCalled();
    });

    test('an undefined captureSentry still captures', async () => {
      await handleError(new Error('boom'), { showToast: false, captureSentry: undefined });

      expect(Sentry.captureException).toHaveBeenCalled();
    });

    test('an explicit false is still honoured — absence and off stay distinct', async () => {
      await handleError(new Error('boom'), { showToast: false, captureSentry: false });

      expect(mockToastHandler).not.toHaveBeenCalled();
      expect(Sentry.captureException).not.toHaveBeenCalled();
    });
  });

  // OPENARABIC-NV, -T5, -PK, -RE, -TC: requests that never got an answer were
  // the biggest share of the issue list.
  describe('a request that never got an answer', () => {
    /** As executeQuery throws it: postgrest-js's message, status 0. */
    const offline = (): Error =>
      Object.assign(
        new Error(
          'Error: fetch failed: UnexpectedException: A data connection is not currently allowed.',
        ),
        { status: 0, code: '' },
      );

    test('leaves a breadcrumb instead of a Sentry event', async () => {
      await handleError(offline(), {
        showToast: false,
        analyticsEventName: 'Articles_Load_Error',
        sentryTags: { location: 'explore' },
      });

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'network',
          level: 'warning',
          data: expect.objectContaining({ event: 'Articles_Load_Error', location: 'explore' }),
        }),
      );
    });

    test('is still counted in analytics', async () => {
      await handleError(offline(), { showToast: false, analyticsEventName: 'Articles_Load_Error' });

      expect(analytics.trackError).toHaveBeenCalledWith(
        'Articles_Load_Error',
        expect.objectContaining({ errorCode: '0' }),
      );
    });

    test('tells the learner it is the connection, not that the screen failed', async () => {
      await handleError(offline(), { toastMessage: STRINGS.FAILED_TO_LOAD_AUDIO_TRACKS });

      expect(mockToastHandler).toHaveBeenCalledWith(
        STRINGS.NO_INTERNET_CONNECTION,
        undefined,
        ToastType.ERROR,
      );
    });

    test('a caller that knows it was the connection can say so', async () => {
      await handleError(new Error('Player ready timeout'), {
        showToast: false,
        networkFailure: true,
      });

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'network' }),
      );
    });

    test('a failure the server answered is still reported', async () => {
      const serverError = Object.assign(new Error('Request timed out'), { status: 504 });

      await handleError(serverError, { showToast: false });

      expect(Sentry.captureException).toHaveBeenCalledWith(serverError);
      expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    });
  });

  test.each([
    { dsn: 'configured', development: true, enabled: false },
    { dsn: undefined, development: false, enabled: false },
    { dsn: '', development: false, enabled: false },
    { dsn: 'configured', development: false, enabled: true },
  ])(
    'gates both Sentry clients for $dsn in development=$development',
    ({ dsn, development, enabled }) => {
      expect(sentryReportingOptions(dsn, development)).toMatchObject({
        enabled,
        enableNative: enabled,
        enableNetworkBreadcrumbs: false,
        tracePropagationTargets: [],
      });
    },
  );

  test('stores a request breadcrumb without its address, for every kind of report', () => {
    const { beforeBreadcrumb } = sentryReportingOptions('configured', false);
    const url = 'https://example.test/rest/v1/reading_list?user_id=eq.1';
    for (const category of ['fetch', 'xhr']) {
      expect(
        beforeBreadcrumb({ category, data: { method: 'GET', status_code: 200, url } }),
      ).toEqual({ category, data: { method: 'GET', status_code: 200 } });
    }
    const other = { category: 'voice', message: 'ready', data: { step: 1 } };
    expect(beforeBreadcrumb(other)).toEqual(other);
  });

  test('removes HTTP spans while retaining navigation timings', () => {
    const options = sentryReportingOptions('configured', false);
    const transaction = options.beforeSendTransaction({
      type: 'transaction',
      spans: [{ op: 'http.client', description: 'GET /private' }, { op: 'navigation' }],
    } as never);
    expect(transaction.spans).toEqual([{ op: 'navigation' }]);
  });

  describe("isDroppedSentryEvent (beforeSend's gate)", () => {
    const abort = Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' });

    test.each([
      'No network connection available',
      'fetch failed: FetchRequestCanceledException: Fetch request has been canceled',
      'The request timed out.',
    ])('drops the production exception with or without its JS hint: %s', message => {
      expect(isDroppedSentryEvent('error', new Error(message))).toBe(true);
      expect(isDroppedSentryEvent('error', undefined, [{ type: 'Error', value: message }])).toBe(
        true,
      );
      expect(isDroppedSentryEvent('fatal', undefined, [{ type: 'Error', value: message }])).toBe(
        false,
      );
    });

    test('drops a network failure captured around handleError, leaving a breadcrumb', () => {
      expect(isDroppedSentryEvent('error', abort)).toBe(true);
      expect(Sentry.addBreadcrumb).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'network' }),
      );
    });

    test('keeps a fatal one: an uncaught AbortError that crashes the app is a bug', () => {
      expect(isDroppedSentryEvent('fatal', abort)).toBe(false);
    });

    test('keeps every other event, and events with no exception', () => {
      expect(isDroppedSentryEvent('error', new Error('boom'))).toBe(false);
      expect(isDroppedSentryEvent(undefined, undefined)).toBe(false);
      // captureMessage hands its own text over as the original exception.
      expect(isDroppedSentryEvent('warning', 'The network connection was lost.')).toBe(false);
      expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    });
  });
});
