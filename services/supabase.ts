import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PostgrestQueryBuilder, Session, User } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { bindReaderResponse, captureReaderExchange } from '@/services/readerAuthExchange';
import { SUPABASE_ANON_KEY, SUPABASE_REQUEST_TIMEOUT_MS, SUPABASE_URL } from '@/constants/supabase';
import type { Database } from '@/types/database.types';
import { handleError } from '@/utils/errorHandling';
import { withTimeout } from '@/utils/async';
import { toError } from '@/utils/toError';

/**
 * Bound Supabase JSON reads through the last byte. Expo fetch resolves on
 * headers, then PostgREST reads text (and GoTrue reads JSON) separately. A
 * stalled body used to outlive both the deadline and caller cancellation.
 * Leave storage downloads and function streams in their original form.
 */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  const request = typeof input === 'object' && 'url' in input ? input : undefined;
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const callerSignal = init?.signal ?? request?.signal;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  else callerSignal?.addEventListener('abort', abortFromCaller);

  const bind = url.startsWith(SUPABASE_URL + '/auth/v1/')
    ? captureReaderExchange(init?.body)
    : undefined;
  const read = async () => {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const jsonApi =
      url.startsWith(SUPABASE_URL + '/rest/v1/') || url.startsWith(SUPABASE_URL + '/auth/v1/');
    if (
      !jsonApi ||
      (init?.method ?? request?.method)?.toUpperCase() === 'HEAD' ||
      [204, 205, 304].includes(response.status)
    )
      return response;

    const body = await response.text();
    if (bind && response.ok) await bindReaderResponse(bind, body);
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };

  try {
    return await withTimeout(read(), SUPABASE_REQUEST_TIMEOUT_MS, () => {
      const error = new Error(`Request timed out after ${SUPABASE_REQUEST_TIMEOUT_MS} ms`);
      error.name = 'TimeoutError';
      controller.abort(error);
      throw error;
    });
  } finally {
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
};

/** supabase-js's own default, named so the stored session can be read back. */
const AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

/**
 * The session as stored on the device, whether or not its access token is
 * still good. For a launch that cannot reach the auth server: `getSession`
 * answers null there, though the account is still signed in.
 */
export async function readStoredSession(): Promise<Session | null> {
  const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  const session = JSON.parse(raw) as Partial<Session> | null;
  return session?.refresh_token && session.user?.id ? (session as Session) : null;
}

/**
 * The signed-in account's id, without the network: whose a write is, for one
 * that can wait for a connection. The request itself still goes through
 * {@link checkAuthentication} when it is sent. Asking that first refused the
 * write offline, because an expired token cannot be refreshed there.
 * @throws Error if nobody is signed in, or someone other than `expectedUserId`
 */
export async function signedInUserId(expectedUserId?: string): Promise<string> {
  const id = (await readStoredSession())?.user.id;
  if (!id || (expectedUserId && id !== expectedUserId)) {
    throw new Error('User must be authenticated');
  }
  return id;
}

/**
 * Supabase client configuration and initialization
 * Relies on Supabase's built-in session management
 */
const client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // Mobile apps don't need URL session detection
    flowType: 'implicit', // Mobile-only: implicit flow for native apps
    debug: false,
  },
  global: {
    fetch: fetchWithTimeout,
  },
  // TanStack Query is the one retry layer. postgrest-js also retries every
  // failed GET three times on its own (1/2/4 s) by default, inside a single
  // queryFn attempt — so a failing read cost up to sixteen HTTP requests, and
  // its retries ran on while offline, where the query layer's policy
  // (`utils/queryRetry.ts`) already stops. Direct callers outside TanStack —
  // the background task — now get one attempt per call.
  db: {
    retry: false,
  },
});

type Table = keyof Database['public']['Tables'];
type WritableTable = 'reading_list' | 'reading_progress' | 'study_words' | 'voice_grading_attempts';

type Query<Name extends Table> = PostgrestQueryBuilder<
  Database['__InternalSupabase'],
  Database['public'],
  Database['public']['Tables'][Name],
  Name
>;

// Only learner-owned tables expose mutations. New content tables default to SELECT.
export const supabase: Omit<typeof client, 'from' | 'schema'> & {
  from<Name extends WritableTable>(name: Name): Query<Name>;
  from<Name extends Table>(name: Name): Pick<Query<Name>, 'select'>;
} = client;

/**
 * Registers the single AppState listener that drives supabase-js token
 * auto-refresh (the documented React Native pattern): the refresh ticker runs
 * only while the app is foregrounded. startAutoRefresh() fires an immediate
 * refresh tick on activation, and any resulting session change is delivered
 * through onAuthStateChange (TOKEN_REFRESHED) — no manual getSession() polling.
 *
 * @returns A cleanup function that removes the listener.
 */
export function setupSupabaseAppStateListener(): () => void {
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });

  return () => subscription.remove();
}

/**
 * Reports an authentication precondition failure exactly once (Sentry +
 * analytics, no toast — see checkAuthentication).
 */
function reportAuthFailure(
  error: Error,
  analyticsEventName: string,
  sentrySeverity: 'error' | 'info',
): Promise<void> {
  return handleError(error, {
    showToast: false,
    analyticsEventName,
    sentrySeverity,
    sentryTags: { location: 'check_authentication' },
  });
}

/**
 * Checks if a user is authenticated and has the expected user ID
 * @param expectedUserId - The user ID to validate against (optional)
 * @returns The authenticated user's session and user object
 * @throws Error if user is not authenticated or IDs don't match
 */
export async function checkAuthentication(expectedUserId?: string): Promise<{
  session: Session;
  user: User;
}> {
  // Each failure path reports exactly once and then throws. The previous
  // try/catch-around-everything wrapper re-reported anything thrown inside it,
  // so a single failure produced three Sentry events and two analytics events —
  // multiplied by every executeAuthenticatedQuery call while signed out.
  //
  // No toast here either: this is an internal precondition check, and every
  // caller already surfaces its own STRINGS message (or redirects to auth) on
  // rejection. Toasting `error.message` also leaked a raw developer string.

  // Modern supabase-js v2 auto-initializes on first use. getSession can either
  // reject outright or resolve with an `error` — both are the same failure here.
  let sessionResult: Awaited<ReturnType<typeof supabase.auth.getSession>>;
  try {
    sessionResult = await supabase.auth.getSession();
  } catch (err) {
    await reportAuthFailure(toError(err), 'Auth_Check_Error', 'error');
    throw err;
  }

  const { data, error } = sessionResult;

  if (error) {
    await reportAuthFailure(error, 'Auth_Check_Error', 'error');
    throw error;
  }

  const session = data.session;
  if (session?.user && (!expectedUserId || session.user.id === expectedUserId)) {
    return { session, user: session.user };
  }

  const isUserMismatch = !!session?.user;
  const error_ = new Error(isUserMismatch ? 'User ID mismatch' : 'User must be authenticated');
  await reportAuthFailure(error_, isUserMismatch ? 'Auth_User_Mismatch' : 'Auth_Required', 'info');
  throw error_;
}
