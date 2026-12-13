# Voice benchmark

## Timing without a device

Run `node scripts/benchmark-voice-timing.mjs` from the root with Node 24+ and the app dependencies installed. It exercises the installed FSMN segment postprocessor and Open Arabic's hands-free recorder with ideal frame probabilities. No weights or recordings are needed. The script reads private TypeScript functions from the pinned package, so review the boundaries and the frame calculation after upgrading.

Each duration starts at ten offsets, 300 through 390 ms in 10 ms steps, relative to 100 ms microphone buffers. The first number in each column heading is the detector minimum and the second is the recorder minimum, both in milliseconds. Each cell counts normal stops, confirmed speech that waits for the timeout, and missed speech in that order.

With react-native-executorch 1.0.0, 300 ms of continuously positive scores gave 0 normal stops, 5 timeouts and 5 misses at 250/250. At 180/200 all ten stopped normally. The recorder needs two consecutive voiced buffers to confirm onset. At the default 250 ms minimum it needs at least three voiced buffers to stop on silence. Lowering the detector minimum alone leaves some confirmed answers waiting for the 25 s hands-free timeout.

These offsets are deterministic scenarios. A real word's duration above the model threshold depends on the voice, microphone and room. Check false starts before changing either minimum.

## Audio on a device

1. Start the development app with `yarn dev`. Use Wi-Fi for the model downloads. Outside an active review, open **Voice benchmark** in the Expo developer menu.
2. Record the prompted words, waiting for the speaking cue. Record silence, room noise and distracting speech as separate noise clips. Repeat the list for more samples. The screen keeps microphone clips in memory and discards results whenever the corpus changes. Closing the panel discards the clips. No review grades are written.
3. Alternatively, with the debug app installed, run `node scripts/voice-fixtures.mjs emulator-5554` using the target's actual serial. This needs adb, espeak-ng and FFmpeg. Choose **Load generated Android samples** to replay the twelve synthetic prompts and seeded pink noise stored in the debug app cache. Keep these results separate from microphone runs.
4. Run FSMN and each recognizer in turn on the same clips. Copy the selectable reports before closing. FSMN replays 100 ms chunks at 16 kHz and counts confirmed noise as a trigger. The late count assumes quiet after the clip. Recognition uses whole clips without capture trimming or gain adjustment to isolate model differences. Android Parakeet uses the session vocabulary. Whisper Base.en and Qwen3-ASR use English and XNNPACK.
5. Compare correct credits, wrong credits, exact transcripts, and warm latency. Wrong credits test the transcript against each other prompt using the app matcher. They are correlated comparisons. The matcher has no personal aliases or extra corpus glosses here. Android RSS samples include the whole app and can miss transient peaks. Restart between model runs with the same generated clips for a cleaner memory comparison. Model size measures cached files. Measure latency on a phone before making a release decision.

Prefer a change that recovers short answers without increasing noise triggers or wrong credits on real recordings. The synthetic timing results alone cannot rank recognizers.

## Upgrade behavior

Signed-in learners who enabled voice get a background Qwen3-ASR 0.6B download on an unmetered connection. Practice warms the recognizer when focused. A previously downloaded Parakeet model remains usable while Qwen downloads. The app holds a completed upgrade until Practice and review release the previous engine. No restart is required.

Qwen uses XNNPACK on both platforms. A 1.5 GB free-space check reserves space for download staging. Older builds without the backend, failed downloads and failed loads use Parakeet. A marker left by process death during native initialization prevents repeated load attempts. Removing the voice model in Practice settings clears both recognizers and the marker. It leaves the small shared voice detector installed.

The benchmark downloads models explicitly, independently of automatic prefetch. The production recognizer uses English for spoken meanings. The attempt's model ID distinguishes Qwen from the Parakeet fallback.
