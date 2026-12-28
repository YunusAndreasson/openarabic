/**
 * Meta (Facebook) App Events
 * Ad attribution for Meta app-promotion campaigns.
 *
 * SILENT-FAILURE DESIGN PATTERN
 * ==============================
 * Mirrors services/analytics.ts: this module never throws and never logs in
 * production. Ad attribution is strictly non-critical — a failure here must not
 * surface to the user or interrupt a study session.
 *
 * AEM-ONLY (NO ATT PROMPT)
 * ========================
 * The app deliberately never shows Apple's App Tracking Transparency prompt.
 * Consequences, which are intentional and should not be "fixed":
 *
 * - iOS: the IDFA is unavailable (zeroed), so Meta attributes through Aggregated
 *   Event Measurement + SKAdNetwork. That yields campaign-level attribution, not
 *   user-level. It is enough to judge cost per install and cost per activation.
 * - Android: no prompt exists, so the Google Advertising ID IS collected (enabled
 *   via `advertiserIDCollectionEnabled` in app.json). Android attribution is
 *   therefore materially better than iOS. Expect the two platforms to disagree.
 *
 * We do not call setUserID or setUserData (advanced matching). Campaign-level
 * attribution does not need them, and sending account identity to Meta is not a
 * trade this app makes. Do not add them without a deliberate decision.
 *
 * The install/launch event (`fb_mobile_activate_app`) is logged natively by the
 * SDK via `autoLogAppEventsEnabled` in app.json — it does not pass through here.
 *
 * DO NOT ADD META TO `ios.privacyManifests.NSPrivacyTrackingDomains`
 * =================================================================
 * That key is not a disclosure list. iOS BLOCKS every domain listed in it unless
 * the user has granted ATT — and this app never asks. Adding Meta's domains there
 * would silently sever app events and kill attribution outright, with no error to
 * observe. The same trap applies to Mixpanel. `NSPrivacyTracking` is false for the
 * matching reason: with no ATT there is no IDFA, so nothing tracks across apps.
 */
import type { AppEventsLogger, Settings } from 'react-native-fbsdk-next';

import { LogBox, NativeModules, Platform } from 'react-native';

import { META_EVENTS } from '@/constants/analytics';

// The exception below is already caught (see resolveAppEventsLogger) and never
// affects app behavior — react-native-fbsdk-next reads native constants at
// require() time (FBAppEventsLogger.ts top-level `getConstants()`), which
// constructs the native AppEventsLoggerImpl and throws if FacebookSdk hasn't
// finished initializing yet. Android's bridge reports that native throw to
// LogBox as a fatal-looking "Uncaught Error" regardless of the JS catch, so
// without this it shows a full red error screen for a condition the retry
// logic below already treats as a safe, expected no-op.
LogBox.ignoreLogs(["Exception in HostObject::get for prop 'FBAppEventsLogger'"]);

// Meta app event parameters are limited to primitives on the wire.
type MetaEventParams = Record<string, string | number>;

let appEventsLogger: typeof AppEventsLogger | null = null;
let isSdkInitialized = false;
const RETRY_DELAYS_MS = [250, 1000, 3000];
const MAX_PENDING_EVENTS = 10;
const pending: { eventName: string; params?: MetaEventParams }[] = [];

// A failed native initialization must leave a later attempt free to retry.
const configureMeta = (): boolean => {
  if (isSdkInitialized) return true;

  try {
    // `react-native-fbsdk-next` eagerly evaluates every barrel export, including
    // AccessTokenTracker. Loading only the two modules used here prevents an
    // unrelated login tracker from crashing first-run analytics on Android.
    const nativeSettings = NativeModules['FBSettings'] as
      Partial<Pick<typeof Settings, 'initializeSDK'>> | null | undefined;
    nativeSettings?.initializeSDK?.();

    const settings = (
      require('react-native-fbsdk-next/lib/commonjs/FBSettings') as {
        default: typeof Settings;
      }
    ).default;

    // A checked-in native project can lag behind app.json plugin settings. Make
    // initialization explicit before the first event so Android never reaches
    // AppEventsLogger with an uninitialized FacebookSdk.
    settings.initializeSDK();

    // Explicit on iOS even though the SDK already derives `false` from an
    // undetermined ATT status. Stating it makes AEM-only mode deliberate rather
    // than incidental, so a future ATT change has to be a conscious edit.
    // iOS-only API — the Android native module does not implement it.
    if (Platform.OS === 'ios') {
      settings.setAdvertiserTrackingEnabled(false).catch(() => {
        // Already the effective default without ATT — nothing to recover.
      });
    }
    isSdkInitialized = true;
    return true;
  } catch {
    return false;
  }
};

const resolveAppEventsLogger = (): typeof AppEventsLogger | null => {
  if (appEventsLogger) return appEventsLogger;
  if (!configureMeta()) return null;

  try {
    // Metro caches failed module evaluation. Probe the native getter first so a
    // transient startup error cannot poison the JS wrapper for the whole launch.
    const nativeLogger = NativeModules['FBAppEventsLogger'] as
      { getConstants: () => unknown } | undefined;
    if (!nativeLogger) return null;
    nativeLogger.getConstants();
    appEventsLogger = (
      require('react-native-fbsdk-next/lib/commonjs/FBAppEventsLogger') as {
        default: typeof AppEventsLogger;
      }
    ).default;
    return appEventsLogger;
  } catch {
    return null;
  }
};

// The first event starts one bounded retry sequence. If it expires, the next
// event can try again. Never retry a call already handed to the native SDK.
const flushPending = (attempt: number): void => {
  const logger = resolveAppEventsLogger();
  if (!logger) {
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) pending.length = 0;
    else setTimeout(() => flushPending(attempt + 1), delay);
    return;
  }

  for (const { eventName, params } of pending.splice(0)) {
    try {
      if (params) logger.logEvent(eventName, params);
      else logger.logEvent(eventName);
    } catch {
      // A failure for one event must not block later events.
    }
  }
};

export const metaEvents = {
  /**
   * Log a Meta app event. Prefer the named helpers below over calling this with
   * an ad-hoc string, so the full set of data shared with Meta stays greppable
   * in constants/analytics.ts.
   */
  log: (eventName: string, params?: MetaEventParams): void => {
    if (pending.length >= MAX_PENDING_EVENTS) return;
    pending.push({ eventName, params });
    if (pending.length === 1) flushPending(0);
  },

  /** Account created. The conversion an install campaign is really buying. */
  logSignUp: (method: string = 'email'): void => {
    metaEvents.log(META_EVENTS.COMPLETED_REGISTRATION, { fb_registration_method: method });
  },

  /** A new learner's first text opened. */
  logTutorialComplete: (): void => {
    metaEvents.log(META_EVENTS.COMPLETED_TUTORIAL, { fb_success: '1' });
  },

  /** Practice session finished — the closest proxy for retention we can send. */
  logPracticeSessionComplete: (wordsReviewed: number): void => {
    metaEvents.log(META_EVENTS.PRACTICE_SESSION_COMPLETE, { words_reviewed: wordsReviewed });
  },
};
