import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { selectHapticsEnabled } from '@/store/settingsSlice';
import { store } from '@/store/store';

/**
 * Standardized haptic feedback patterns for consistent user experience
 * Based on semantic meaning rather than technical implementation
 *
 * Platform routing: iOS maps to the UIKit feedback generators. Android uses
 * performAndroidHapticsAsync — the expo-haptics docs deprecate the classic
 * impactAsync/notificationAsync path there (it's simulated through the legacy
 * Vibrator API), while performAndroidHapticsAsync drives the device's haptics
 * engine with semantic HapticFeedbackConstants and needs no VIBRATE permission.
 *
 * ---
 *
 * THE LADDER
 *
 * These functions have been reassigned three times now, each pass fixing one
 * call site and leaving the ordering to chance, so the ordering is written down
 * here. One rule holds it together:
 *
 *   **No press may ever outweigh an outcome.**
 *
 * A press is the user asking; an outcome is the app answering. When a button
 * buzzes harder than the grade it leads to — which is what the review session
 * did, revealing on Light and grading "Guessed" on Selection — every tap feels
 * consequential and no result feels like a result.
 *
 *   none    leaving          (nothing)           closing a screen: X, back, and
 *                                                a Continue or Done that only
 *                                                leaves. The screen going away
 *                                                is the answer.
 *   tier 0  acknowledge      selectionFeedback   the faintest thing available.
 *                                                Any press that only moves the
 *                                                UI: reveal, retry, a choice,
 *                                                a row dragged past another.
 *                                                A switch uses toggleFeedback,
 *                                                the same rung.
 *   tier 1  outcome, soft    lightFeedback       a real result, lightly held —
 *                                                "Guessed". Also the mic going
 *                                                live, which is the app saying
 *                                                "go" rather than "heard you",
 *                                                and a drag that has taken: a
 *                                                row dropped, a list pulled.
 *   —       held             mediumFeedback      a finger held long enough: the
 *                                                word is saved, the row is
 *                                                lifted. Nothing moved under
 *                                                it, so this is how it knows.
 *   tier 2  outcome, firm    commitFeedback      a decision now fact — a card
 *                                                recalled cleanly, or a
 *                                                "Forgot" the learner reported
 *                                                honestly; the ring carries
 *                                                which, not the buzz. Also a
 *                                                word, a saved text or an
 *                                                account that is now gone.
 *   tier 3  outcome, adverse errorFeedback       scored against the user by the
 *                                                app — a voice answer the
 *                                                recognizer judged a miss.
 *   —       app's fault      warningFeedback     not the user's outcome at all:
 *                                                dead mic, silent prompt, a
 *                                                word it would not or could not
 *                                                save or remove.
 *   —       session scale    successFeedback     rare by construction: a
 *                                                finished session, an account
 *                                                opened.
 *
 * Adding a haptic to a control? Start at tier 0 and only climb if you can say
 * what outcome it reports.
 *
 * One tap, one haptic. A button whose action reports its own outcome is silent
 * itself (`hapticType="none"`), and so is anything that asks "are you sure?":
 * the row or bin that opens the question, and both answers. The system's own
 * alerts are silent too. The haptic comes when the word is gone.
 */

/** Minimum time between two firings of the SAME haptic pattern. */
const HAPTIC_DEBOUNCE_MS = 50;

/**
 * The distinct haptic patterns, used as debounce keys.
 *
 * The debounce is deliberately PER-PATTERN rather than global. A global block
 * meant that two semantically different haptics landing in the same 50ms —
 * exactly what happens when a reveal is followed immediately by a grade, or a
 * mic goes live on the heels of the tap that armed it — silently dropped the
 * second one. The user then felt a random subset
 * of the feedback the UI was trying to give. Repeats of the *same* pattern are
 * still what we want to swallow (double-fired press handlers), so keying by
 * pattern keeps the original protection without eating real signal.
 */
type HapticKind =
  | 'selection'
  | 'toggle-on'
  | 'toggle-off'
  | 'light'
  | 'medium'
  | 'commit'
  | 'success'
  | 'warning'
  | 'error';

const blockedKinds = new Set<HapticKind>();

/**
 * Internal function to check if haptic feedback should be triggered
 * based on debounce timing and user preferences
 */
const shouldTriggerHaptic = (kind: HapticKind): boolean => {
  // Explicitly `!== false` (via the selector), because the flag is absent from
  // state persisted before it existed and absent must mean ON — see
  // selectHapticsEnabled for why a truthiness check silently muted the app.
  if (!selectHapticsEnabled(store.getState())) {
    return false;
  }

  if (blockedKinds.has(kind)) {
    return false;
  }

  blockedKinds.add(kind);
  setTimeout(() => {
    blockedKinds.delete(kind);
  }, HAPTIC_DEBOUNCE_MS);

  return true;
};

/**
 * Fire a haptic without awaiting it, swallowing rejection.
 *
 * Every expo-haptics call returns a Promise<void>, and these helpers are
 * deliberately fire-and-forget (`: void`). Dropping the promise meant a device
 * with no haptics engine — common on budget/older Android hardware, which
 * rejects with "A haptics engine is not available on this device" — produced an
 * *unhandled rejection* on every single tap. Sentry's global handler reported
 * each one, making this the single largest source of production errors.
 *
 * Haptics are cosmetic: there is nothing to recover from and nothing to tell
 * the user, so the rejection is discarded rather than routed to handleError.
 */
const fireHaptic = (haptic: Promise<void>): void => {
  haptic.catch(() => {
    // No haptics engine / haptics unavailable — cosmetic only, nothing to do.
  });
};

/**
 * An Android constant, the API level that introduced it, and the constant used
 * below that level.
 *
 * expo-haptics resolves the constant by reflection and rejects when the OS
 * predates it, and `fireHaptic` swallows that rejection. So without a floor a
 * pattern on `Confirm`/`Reject` (API 30) or `Segment_Tick` (API 34) is silent on
 * every device below it: Android 8–10 or 8–13 with minSdk 26. A fallback must
 * come from the set every API level has (Clock_Tick, Context_Click,
 * Keyboard_Tap, Long_Press, Virtual_Key), or it fails the same way.
 */
interface AndroidHaptic {
  type: Haptics.AndroidHaptics;
  since: number;
  fallback: Haptics.AndroidHaptics;
}

/** A constant every API level has. */
const always = (type: Haptics.AndroidHaptics): AndroidHaptic => ({
  type,
  since: 0,
  fallback: type,
});

/** `Platform.Version` is the SDK_INT integer on Android. Read per call, like `Platform.OS`. */
const androidConstant = ({ type, since, fallback }: AndroidHaptic): Haptics.AndroidHaptics =>
  Number(Platform.Version) >= since ? type : fallback;

/**
 * The platform pair behind every haptic.
 *
 * Each used to be written out as the same nine-line body — debounce gate,
 * Platform branch, one Android constant, one iOS call — which is three lines of
 * ceremony per pattern and one more place for the two platforms to drift apart.
 * The iOS side is a thunk so no promise is constructed on Android.
 *
 * Keyed by `HapticKind` directly. It was keyed by an `Extract<>` subset back
 * when `detentFeedback` took its tone as a runtime argument and so kept its own
 * body; that function is gone, every kind now lives here, and a subset alias
 * would only be a third place to remember when adding one.
 *
 * The Android constants are named for moments, not strengths, so the ladder has
 * to be read off what the system plays for each. From faintest to strongest
 * (AOSP, Android 10 to 15; a phone maker may tune its own):
 *
 *   texture tick   Clock_Tick, Segment_Frequent_Tick
 *   tick           Context_Click, Segment_Tick, Gesture_End
 *   click          Virtual_Key, Confirm, Gesture_Start
 *   heavy click    Long_Press, Drag_Start
 *   double click   Reject
 *
 * Commit used to be Clock_Tick and light Virtual_Key, so on Android a recalled
 * card was the faintest thing in the app and "Guessed" outweighed it.
 */
const HAPTIC_PATTERNS: Record<HapticKind, { android: AndroidHaptic; ios: () => Promise<void> }> = {
  selection: {
    android: always(Haptics.AndroidHaptics.Clock_Tick),
    ios: () => Haptics.selectionAsync(),
  },
  // Android has a pair made for switches, the off softer than the on. iOS has
  // one texture for a value that changed.
  'toggle-on': {
    android: {
      type: Haptics.AndroidHaptics.Toggle_On,
      since: 34,
      fallback: Haptics.AndroidHaptics.Clock_Tick,
    },
    ios: () => Haptics.selectionAsync(),
  },
  'toggle-off': {
    android: {
      type: Haptics.AndroidHaptics.Toggle_Off,
      since: 34,
      fallback: Haptics.AndroidHaptics.Clock_Tick,
    },
    ios: () => Haptics.selectionAsync(),
  },
  light: {
    android: always(Haptics.AndroidHaptics.Context_Click),
    ios: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  },
  medium: {
    android: always(Haptics.AndroidHaptics.Long_Press),
    ios: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  },
  commit: {
    android: always(Haptics.AndroidHaptics.Virtual_Key),
    ios: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid),
  },
  success: {
    android: {
      type: Haptics.AndroidHaptics.Confirm,
      since: 30,
      fallback: Haptics.AndroidHaptics.Virtual_Key,
    },
    ios: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  },
  // Android has no Warning analogue — `Reject` is its closest semantic
  // constant, the same one `error` uses, so the two collapse into one texture
  // there. That is a limitation of the platform's palette, not an oversight.
  // Below API 30 both take the heavier `Long_Press` click.
  warning: {
    android: {
      type: Haptics.AndroidHaptics.Reject,
      since: 30,
      fallback: Haptics.AndroidHaptics.Long_Press,
    },
    ios: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  },
  error: {
    android: {
      type: Haptics.AndroidHaptics.Reject,
      since: 30,
      fallback: Haptics.AndroidHaptics.Long_Press,
    },
    ios: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  },
};

const fire = (kind: HapticKind): void => {
  if (!shouldTriggerHaptic(kind)) {
    return;
  }
  const pattern = HAPTIC_PATTERNS[kind];
  fireHaptic(
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(androidConstant(pattern.android))
      : pattern.ios(),
  );
};

/**
 * The faintest thing available, for a press that only moves the UI:
 * - Revealing a card, playing audio, trying again
 * - Picking one of several: a filter, a font, a segment
 * - A dragged row passing another
 */
export const selectionFeedback = (): void => fire('selection');

/**
 * A switch flipped, given its new value. Call it after the change, so turning
 * haptics on is felt and turning them off is not.
 */
export const toggleFeedback = (on: boolean): void => fire(on ? 'toggle-on' : 'toggle-off');

/**
 * A soft result:
 * - "Guessed"
 * - The mic going live
 * - A drag that has taken: a row dropped in its new place, a list pulled far
 *   enough to refresh
 */
export const lightFeedback = (): void => fire('light');

/**
 * A finger held long enough: a word saved by a long press, a playlist row
 * picked up. It lands under a finger that has not moved, so it is firmer than
 * a press.
 */
export const mediumFeedback = (): void => fire('medium');

/**
 * The moment a decision is COMMITTED and the outcome is now fact — a review
 * card graded correct, a word taken out of practice, storage cleared.
 *
 * `Rigid` / `Virtual_Key` — the mechanism closing. Deliberately its own debounce
 * key: the key is per-MOMENT, not per-texture, so a commit can never be
 * swallowed by another tick that happens to land in the same 50ms window. (It
 * once shared a key with a swipe's threshold detent, which a fast flick could
 * follow within a frame or two; the gesture is gone, the separation is still
 * correct.)
 *
 * Chosen over `successFeedback` for a graded card on weight. This fires on
 * roughly nine cards in ten, and iOS's Success texture is a two-tap
 * notification — distinctive once, noise twenty times a session.
 */
export const commitFeedback = (): void => fire('commit');

/**
 * Success feedback for positive outcomes like:
 * - Successful operations
 * - Achievements
 * - Completion states
 *
 * Reserved for rare, session-scale moments: a completed review session, an
 * account opened, the first texts added. A single graded card uses
 * `commitFeedback` — see there for why.
 */
export const successFeedback = (): void => fire('success');

/**
 * Warning feedback for "something went wrong, and it wasn't your fault":
 * - The microphone never opened, or opened deaf
 * - The Arabic prompt failed to play
 * - We captured audio but nothing usable came out of it
 * - A save was refused, or a change already felt had to be taken back
 *
 * Distinct from `errorFeedback`, which scores an outcome against the user. The
 * cases above are the app failing, and total silence is worse than a soft
 * warning: after speaking into a mic you cannot tell "heard nothing" from
 * "still thinking".
 *
 * iOS has a dedicated Warning notification texture; Android does not — see the
 * `warning` entry in HAPTIC_PATTERNS.
 */
export const warningFeedback = (): void => fire('warning');

/**
 * An outcome scored against the learner: a spoken answer the recognizer judged
 * a miss. A failure of the app's own is `warningFeedback`.
 */
export const errorFeedback = (): void => fire('error');
