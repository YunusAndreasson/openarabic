// Run with Node 24+. Exercise the installed FSMN segmenter and the real recorder
// with ideal frame probabilities. This measures timing, never acoustic accuracy.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const speech = read(
  'node_modules/react-native-executorch/src/extensions/speech/tasks/fsmnVoiceActivityDetection.ts',
);
const models = read('node_modules/react-native-executorch/src/models.ts');
const recorder = read('lib/voice/recording.ts');

// These are private functions in native-only modules. Keep their source intact
// and fail loudly if a dependency update moves either boundary.
function section(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error('Review timing benchmark source boundaries for ' + start);
  return source.slice(from, to);
}
const source = [
  section(speech, 'export const FSMN_VAD_SAMPLE_RATE_HZ', 'export type VadOptions'),
  section(speech, 'function postprocess(', 'export type FsmnVoiceActivityDetector'),
  section(recorder, 'export const TARGET_SAMPLE_RATE', 'export interface RecordingHandlers'),
  'const defaults = ' +
    section(
      models.slice(models.indexOf('const FSMN_VAD_XNNPACK_FP32:')),
      'defaultOptions: {',
      '\n  },',
    ).slice('defaultOptions: '.length) +
    '};',
  `function simulate(duration, phase, threshold, minimum) {
    const config = {...withHandsFreeBudget(DEFAULT_RECORDING_CONFIG), minSpeechMs:minimum};
    let state = initialGateState();
    const onset = 300 + phase;
    // The entire scored interval fits inside the 2.5 s stream window.
    for(let ms=100;ms<=2400;ms+=100){
      const scores = new Float32Array(Math.floor((ms*16-FRAME_LENGTH)/HOP_LENGTH)).fill(1);
      scores.fill(0, onset/10, (onset+duration)/10);
      const last = postprocess(scores,{...defaults,minSpeechDurationMs:threshold}).at(-1);
      const voiced = !!last && (ms/1000-last.end)*1000<=DEFAULT_DETECTION_MARGIN_MS;
      const step = stepEnergyGate(state,{rms:0,bufferMs:100,elapsedMs:ms,voiced},config);
      state=step.state;
      if(step.stop) return step.stop==='silence' ? 'close' : 'timeout';
    }
    // Only silence remains. Let the real timers decide exactly how it ends.
    for(let ms=2500;ms<=config.maxDurationMs;ms+=100){
      const step=stepEnergyGate(state,{rms:0,bufferMs:100,elapsedMs:ms,voiced:false},config);
      state=step.state;
      if(step.stop) return !state.speechSeen ? 'miss' : step.stop==='silence' ? 'close' : 'timeout';
    }
    throw new Error('No stop decision');
  }
  ({simulate, defaults, config:DEFAULT_RECORDING_CONFIG})`,
]
  .join('\n')
  .replaceAll('export ', '');
const { simulate, defaults, config } = runInNewContext(stripTypeScriptTypes(source));
console.log(
  'Ideal speech scores, 10 onset offsets per duration. Counts = normal close / confirmed but waits for timeout / missed.',
);
const table = [];
for (const duration of [100, 150, 180, 200, 250, 300, 350, 400, 450, 500, 600]) {
  const row = { duration };
  for (const [threshold, minimum] of [
    [defaults.minSpeechDurationMs, config.minSpeechMs],
    [250, 200],
    [180, 250],
    [120, 250],
    [180, 200],
    [120, 200],
  ]) {
    const counts = { close: 0, timeout: 0, miss: 0 };
    for (let phase = 0; phase < 100; phase += 10)
      counts[simulate(duration, phase, threshold, minimum)]++;
    row[threshold + '/' + minimum] = Object.values(counts).join('/');
  }
  table.push(row);
}
console.table(table);
