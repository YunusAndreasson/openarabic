# Voice adoption in Mixpanel

Start with installs from the first build containing these events. Use the existing anonymous identity and segment by install date, platform and app version. A sign-out resets the anonymous identity. For upgraded installs, `first_time` on a newly added event can mean first observed since instrumentation began.

## Guest discovery

Build a seven-day unique-user funnel from **Voice Guest Preview** to **Voice Guest Action** (sign-in or sign-up), **Sign In** or **Sign Up**, **Voice Review Opened**, and **Voice Match** filtered to `heardSpeech=true`. Break down by the first step's `source` (practice or save_word). Compare the explicit keep_reading action separately. Closing the sheet or leaving the tab can also end a visit. These are account choices after seeing the copy, so conversion alone cannot establish that the copy caused sign-up.

## First review

Use **Voice Review Opened** with `first_time=true` as the denominator, split by `readiness`. This includes people with voice off. Measure the share ready on the first card and the share reaching **Voice Answer Available** within a minute. Inspect median and p90 `elapsedMs` among those who reached availability. This is wall time since the first recall card, including time away. Each event fires at most once per mounted review. Compare **Voice Preference Changed** with `enabled=false` by source to distinguish onboarding opt-outs from later removals.

## Setup and recognition

- Split **Voice Download Deferred** by reason. Compare **Voice Download Started** and **Voice Download Finished** by modelId, upgrading and metered. Count completed, failed and paused attempts separately. Cached models skip downloads and interrupted processes can leave a start without a finish. **Voice Model Failed** gives the error category.
- Follow **Voice Answer Available** through **Voice Arm**, **Voice Transcript** and **Voice Match**. Separate automatic arms from taps using trigger. Investigate **Voice Mic Denied** before attributing drop-off to recognition.
- Compare median and p90 transcribeMs from **Voice Transcript** by modelId for detected speech, excluding timeouts. Report timeout rate separately. Compare the matched share of **Voice Match** events for detected speech by model and handsFree. A mismatch can reflect a wrong answer, recognition error or grading rule. Use the [local benchmark](voice-benchmark.md) for controlled comparisons.
