import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import BlobUtil from 'react-native-blob-util';
import type * as Torch from 'react-native-executorch';
import { createSTT } from 'react-native-sherpa-onnx/stt';

import { VOICE_HOTWORDS_ENABLED } from '@/constants/voiceModel';
import {
  DEFAULT_RECORDING_CONFIG,
  initialGateState,
  stepEnergyGate,
  TARGET_SAMPLE_RATE,
  VoiceCaptureSession,
  withHandsFreeBudget,
} from '@/lib/voice/recording';
import { prepareHotwordFiles } from '@/services/voiceHotwordFiles';
import { parakeetForBenchmark } from '@/services/voiceModelStore';
import { mergeHotwords } from '@/utils/voiceHotwords';
import { matchSingleWord, normalize } from '@/utils/voiceMatching';

import prompts from './voicePrompts.json';
export { prompts };
export const candidates = ['FSMN', 'Parakeet', 'Whisper Base.en', 'Qwen3-ASR 0.6B'] as const;
type Candidate = (typeof candidates)[number];
export interface Clip {
  word: string;
  audio: Float32Array;
}
const rate = TARGET_SAMPLE_RATE;
const frame = rate / 10;

// No model decides what makes it into the corpus. Disable trimming and gain
// during capture so even an answer the production gate misses is replayable.
export async function recordClip(word: string, status: (text: string) => void): Promise<Clip> {
  const session = new VoiceCaptureSession();
  const config = {
    ...DEFAULT_RECORDING_CONFIG,
    energyGateEnabled: false,
    gainNormalizeEnabled: false,
    onsetConfirmMs: 10000,
  };
  try {
    await session.open(config);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 3000);
      const fail = (message: string) => {
        clearTimeout(timer);
        reject(new Error(message));
      };
      session.onStreamError(fail);
      session.beginWindow(
        {
          onCapturing: () => status(word ? 'Say “' + word + '” now' : 'Record room noise now'),
          onAutoStop: () => fail('Microphone stopped early'),
        },
        config,
      );
    });
    const audio = session.endWindow().waveform;
    if (audio.length < rate * 2) throw new Error('Insufficient audio. Record again.');
    return { word, audio };
  } finally {
    await session.close({ releaseSession: true });
  }
}

export async function generatedClips(): Promise<Clip[]> {
  const clips: Clip[] = [];
  for (const word of [...prompts, '']) {
    const file = new File(
      Paths.cache,
      'voice-benchmark',
      (word || 'noise').replaceAll(' ', '-') + '.f32',
    );
    if (!file.exists) throw new Error('Run scripts/voice-fixtures.mjs on the Android host first.');
    const bytes = await file.bytes();
    clips.push({
      word,
      audio: new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4),
    });
  }
  return clips;
}

function torch() {
  const api = require('react-native-executorch') as typeof Torch;
  api.setTelemetryEnabled(false);
  return api;
}

function gateResult(
  detector: Torch.FsmnVoiceActivityDetector,
  audio: Float32Array,
  threshold: number,
) {
  detector.resetStream();
  let voiced = false;
  const config = withHandsFreeBudget(DEFAULT_RECORDING_CONFIG);
  let state = initialGateState();
  // Include enough trailing quiet for the rolling window to forget the clip.
  const input = new Float32Array((Math.ceil(audio.length / frame) + 25) * frame);
  input.set(audio);
  for (let i = 0; i < input.length; i += frame) {
    const event = detector.detectVoiceOnStream(input.subarray(i, i + frame), {
      minSpeechDurationMs: threshold,
      detectionMargin: 100,
    });
    if (event) voiced = event === 'speechStart';
    const step = stepEnergyGate(
      state,
      { rms: 0, bufferMs: 100, elapsedMs: (i + frame) / 16, voiced },
      config,
    );
    state = step.state;
    if (step.stop) break;
  }
  return state;
}

async function benchmarkVad(clips: Clip[], signal: AbortSignal) {
  const api = torch();
  const model = await api.download(api.models.voiceActivityDetection.FSMN_VAD.DEFAULT, { signal });
  const detector = await api.createFsmnVoiceActivityDetector(model);
  const rows: string[] = [];
  try {
    for (const threshold of [250, 180, 120]) {
      const states = [];
      for (const clip of clips) {
        signal.throwIfAborted();
        states.push({ ...gateResult(detector, clip.audio, threshold), word: clip.word });
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      for (const minimum of [250, 200]) {
        const speech = states.filter(s => s.word);
        const misses = speech.filter(s => !s.speechSeen);
        const stalls = speech.filter(s => s.speechSeen && s.speechMs < minimum);
        const noise = states.filter(s => !s.word);
        rows.push(
          `${threshold}/${minimum} ms · ${speech.length - misses.length - stalls.length}/${speech.length} normal · ${misses.length} missed · ${stalls.length} late · ${noise.filter(s => s.speechSeen).length}/${noise.length} noise triggers`,
        );
      }
    }
    return rows.join('\n');
  } finally {
    detector.dispose();
  }
}

async function recognizer(name: Exclude<Candidate, 'FSMN'>, signal: AbortSignal) {
  if (name === 'Parakeet') {
    const localPath = await parakeetForBenchmark();
    const bias = VOICE_HOTWORDS_ENABLED
      ? await prepareHotwordFiles(localPath, mergeHotwords('', prompts))
      : {};
    signal.throwIfAborted();
    const size = new Directory(localPath.startsWith('/') ? 'file://' + localPath : localPath).size;
    const engine = await createSTT({
      modelPath: { type: 'file', path: localPath },
      modelType: 'nemo_transducer',
      numThreads: 2,
      ...bias,
    });
    return {
      size,
      run: async (audio: Float32Array) =>
        (await engine.transcribeSamples(Array.from(audio), rate)).text,
      close: () => engine.destroy(),
    };
  }
  const api = torch();
  const models = api.models.speechToText;
  const model = await api.download(
    name === 'Whisper Base.en'
      ? models.WHISPER.EN.BASE.XNNPACK_INT8
      : models.QWEN3_ASR.SIZE_0_6B.XNNPACK_8DA4W,
    { signal },
  );
  signal.throwIfAborted();
  const size = [model.modelPath, model.tokenizerPath, model.vadModel.modelPath].reduce<number>(
    (sum, path) =>
      typeof path === 'string'
        ? sum + new File(path.startsWith('/') ? 'file://' + path : path).size
        : sum,
    0,
  );
  const engine =
    model.name === 'qwen3-asr'
      ? await api.createQwen3AsrSpeechToText(model)
      : await api.createWhisperSpeechToText(model);
  return {
    size,
    run: (audio: Float32Array) => engine.transcribe(audio, { language: 'en' }),
    close: () => engine.dispose(),
  };
}

// Android process RSS includes the rest of the app. Sample between clips so
// the read itself never contributes to a transcription timing.
async function processRssMb() {
  if (Platform.OS !== 'android') return null;
  try {
    const status = await BlobUtil.fs.readFile('/proc/self/status', 'utf8');
    const kb = /VmRSS:\s+(\d+)/.exec(status)?.[1];
    return kb ? Math.round((Number(kb) * 1024) / 1e6) : null;
  } catch {
    return null;
  }
}

export async function benchmark(
  name: Candidate,
  clips: Clip[],
  signal: AbortSignal,
  status: (text: string) => void,
) {
  if (name === 'FSMN') return benchmarkVad(clips, signal);
  const before = await processRssMb();
  let largest = 0;
  const engine = await recognizer(name, signal);
  const timings: number[] = [];
  const details: string[] = [];
  let credited = 0,
    exact = 0,
    falseCredits = 0,
    negatives = 0;
  try {
    signal.throwIfAborted();
    await engine.run(new Float32Array(rate));
    for (const { word, audio } of clips) {
      signal.throwIfAborted();
      status(`${name} · ${details.length + 1}/${clips.length}`);
      const start = performance.now();
      const spoken = (await engine.run(audio)).trim();
      timings.push(performance.now() - start);
      largest = Math.max(largest, (await processRssMb()) ?? 0);
      const hit = word && matchSingleWord({ spoken, expected: word }).matched;
      if (hit) credited++;
      if (word && normalize(spoken) === normalize(word)) exact++;
      // The other prompts are deliberately distinct meanings. Count wrong-card
      // credits separately, including any hallucinated answers on room noise.
      const wrong = prompts.filter(expected => expected !== word);
      negatives += wrong.length;
      const errors = wrong.filter(expected => matchSingleWord({ spoken, expected }).matched);
      falseCredits += errors.length;
      details.push(
        `${word || 'Room'} → ${spoken || '∅'}${hit ? ' ✓' : ''}${errors.length ? ' · wrong credit ' + errors.join(', ') : ''}`,
      );
    }
  } finally {
    await engine.close();
  }
  timings.sort((a, b) => a - b);
  const percentile = (p: number) => Math.round(timings[Math.ceil(timings.length * p) - 1] ?? 0);
  const total = clips.filter(c => c.word).length;
  return [
    `${credited}/${total} credited · ${exact} exact · ${falseCredits}/${negatives} wrong credits`,
    `p50 ${percentile(0.5)} ms · p95 ${percentile(0.95)} ms · ${engine.size ? Math.round(engine.size / 1e6) + ' MB' : 'size unavailable'}`,
    ...(before && largest
      ? ['App RSS before load ' + before + ' MB · highest sample ' + largest + ' MB']
      : []),
    ...details,
  ].join('\n');
}
