// Populate only the debug app's private cache. No microphone or remote TTS.
import { execFileSync } from 'node:child_process';
import prompts from '../components/dev/voicePrompts.json' with { type: 'json' };

const serial = process.argv[2];
if (!serial) throw new Error('Usage: node scripts/voice-fixtures.mjs emulator-5554');
const dir = 'cache/voice-benchmark';
const run = (args, input) =>
  execFileSync('adb', ['-s', serial, 'exec-in', 'run-as', 'com.edenmind.OpenArabic', ...args], {
    input,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
const convert = (args, input) =>
  execFileSync(
    'ffmpeg',
    ['-loglevel', 'error', ...args, '-ar', '16000', '-ac', '1', '-f', 'f32le', 'pipe:1'],
    { input },
  );
const clips = prompts.map(word => {
  const wav = execFileSync('espeak-ng', ['--stdout', '-v', 'en-us', '-s', '175', word]);
  return convert(['-i', 'pipe:0', '-af', 'adelay=400:all=1,apad=whole_dur=3', '-t', '3'], wav);
});
clips.push(convert(['-f', 'lavfi', '-i', 'anoisesrc=color=pink:duration=3:amplitude=0.1:seed=17']));
run(['mkdir', '-p', dir]);
for (const [i, clip] of clips.entries()) {
  if (clip.length !== 3 * 16000 * 4) throw new Error('Expected three seconds of mono float32');
  const path = dir + '/' + (prompts[i] ?? 'noise').replaceAll(' ', '-') + '.f32';
  run(['tee', path], clip);
  const bytes = execFileSync('adb', [
    '-s',
    serial,
    'exec-out',
    'run-as',
    'com.edenmind.OpenArabic',
    'cat',
    path,
  ]);
  if (!bytes.equals(clip)) throw new Error('Failed to verify ' + path);
}
console.log('Verified ' + clips.length + ' samples in the Android debug app cache.');
