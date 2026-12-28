import {
  exists,
  getFSInfo,
  hash,
  mkdir,
  readFile,
  unlink,
  writeFile,
} from '@dr.pogodin/react-native-fs';
import type * as BackgroundDownloader from '@kesha-antonov/react-native-background-downloader';
import type * as Torch from 'react-native-executorch';
import { Platform } from 'react-native';

import { createSerialQueue } from '@/utils/createSerialQueue';
import { withTimeout } from '@/utils/async';

export type LocalQwen = Torch.Qwen3AsrSttModel & {
  modelPath: string;
  vadModel: Torch.FsmnVadModel & { modelPath: string };
};

// Loading the JS entry itself can throw on a legacy binary or an unsupported ABI.
// Both platforms already ship XNNPACK for FSMN. Avoid the iOS MLX default.
export function qwenSource() {
  try {
    const api = require('react-native-executorch') as typeof Torch;
    if (!api.getRegisteredBackends().some(name => name.toLowerCase().startsWith('xnnpack')))
      return null;
    api.setTelemetryEnabled(false);
    const remote = api.models.speechToText.QWEN3_ASR.SIZE_0_6B.XNNPACK_8DA4W;
    if (typeof remote.modelPath !== 'string' || typeof remote.vadModel.modelPath !== 'string')
      return null;
    const local: LocalQwen = {
      ...remote,
      modelPath: api.getResourceCachePath(remote.modelPath),
      tokenizerPath: api.getResourceCachePath(remote.tokenizerPath),
      vadModel: {
        ...remote.vadModel,
        modelPath: api.getResourceCachePath(remote.vadModel.modelPath),
      },
    };
    return { api, remote, local };
  } catch {
    return null;
  }
}

type Source = NonNullable<ReturnType<typeof qwenSource>>;
const marker = (model: LocalQwen) => model.modelPath + '.loading';
const checksum = (model: LocalQwen) => model.modelPath + '.sha256';
const files = (model: LocalQwen) => [model.modelPath, model.tokenizerPath];
/** A model file, and the two names it can have while it downloads. */
const DOWNLOAD_SUFFIXES = ['', '.partial', '.chunk'];
async function remove(path: string) {
  if (await exists(path)) await unlink(path);
}

/** Every path this model can take up on disk. */
export function qwenFiles(): string[] {
  const source = qwenSource();
  if (!source) return [];
  return files(source.local).flatMap(path => DOWNLOAD_SUFFIXES.map(suffix => path + suffix));
}

export async function removeQwen() {
  const source = qwenSource();
  if (!source) return;
  const { local } = source;
  // ExecuTorch 1.0 uses the destination basename as its native task ID.
  // Stop only these model files, including paused downloads from prior launches.
  // FSMN is also used independently by the recorder.
  const ids = new Set(files(local).map(path => path.split('/').pop()));
  try {
    const { getExistingDownloadTasks } =
      require('@kesha-antonov/react-native-background-downloader') as typeof BackgroundDownloader;
    for (const task of await getExistingDownloadTasks()) {
      if (ids.has(task.id)) await task.stop();
    }
  } catch {
    // Older builds can use the in-process downloader without a native task.
  }
  for (const path of files(local)) {
    for (const suffix of DOWNLOAD_SUFFIXES) await remove(path + suffix);
  }
  await remove(checksum(local));
  await remove(marker(local));
}

async function digest(model: LocalQwen) {
  const values = [];
  for (const path of files(model)) values.push(await hash(path, 'sha256'));
  return values.join('\n');
}

// ExecuTorch validates lengths before publishing a completed download. Record
// its local digests to detect later damage before opening native model files.
export async function cachedQwen({ local }: Source) {
  if (!(await exists(checksum(local))) || !(await exists(local.vadModel.modelPath))) return null;
  for (const path of files(local)) if (!(await exists(path))) return null;
  if ((await digest(local)) !== (await readFile(checksum(local), 'utf8'))) {
    await removeQwen();
    return null;
  }
  return local;
}

export async function canLoadQwen({ local }: Source) {
  // If the process died during a first load (e.g. native OOM), don't put
  // the user into a crash loop every time they open Practice.
  return !(await exists(marker(local)));
}

export async function downloadQwen(
  { api, remote, local }: Source,
  signal: AbortSignal,
  onProgress: (value: number) => void,
) {
  const { freeSpace, freeSpaceEx } = await getFSInfo();
  // Leave room for native staging as well as the final model.
  if (
    freeSpace < 1_500_000_000 ||
    (Platform.OS === 'android' && freeSpaceEx > 0 && freeSpaceEx < 1_500_000_000)
  )
    throw new Error('Insufficient disk space for Qwen');
  if (Platform.OS === 'ios')
    await mkdir(local.modelPath.slice(0, local.modelPath.lastIndexOf('/')), {
      NSURLIsExcludedFromBackupKey: true,
    });
  signal.throwIfAborted();
  await api.download(remote, { signal, onProgress });
  signal.throwIfAborted();
  const sums = await digest(local);
  signal.throwIfAborted();
  await writeFile(checksum(local), sums, 'utf8');
  return local;
}

// Model load, inference and disposal share a queue across React generations.
// A cancelled review can still have native work running on a worklet.
const enqueue = createSerialQueue();
export function openQwen(model: LocalQwen) {
  let closed = false;
  const isClosed = () => closed;
  let runner: Torch.Qwen3AsrSpeechToText | undefined;
  const ready = enqueue(async () => {
    if (isClosed()) return;
    const source = qwenSource();
    if (!source) throw new Error('Qwen runtime unavailable');
    await writeFile(marker(model), 'loading', 'utf8');
    try {
      runner = await source.api.createQwen3AsrSpeechToText(model);
      if (!isClosed()) await runner.transcribe(new Float32Array(8000), { language: 'en' });
    } finally {
      await remove(marker(model));
    }
  });
  return {
    ready: withTimeout(ready, 45000, () => {
      throw new Error('Qwen load timed out');
    }),
    transcribe: (audio: Float32Array) => {
      // Reject stalled work before the review deadline. Keep the native
      // operation on the serial queue until it actually finishes so teardown
      // never frees buffers under an in-flight worklet.
      const task = enqueue(async () => {
        if (isClosed() || !runner || !audio.length) return null;
        return (await runner.transcribe(audio, { language: 'en' })).trim();
      });
      return withTimeout(task, 14000, () => {
        runner?.transcribeStop();
        throw new Error('Qwen transcription timed out');
      });
    },
    close: () => {
      if (isClosed()) return;
      closed = true;
      runner?.transcribeStop();
      void enqueue(async () => {
        runner?.dispose();
        runner = undefined;
      }).catch(() => undefined);
    },
  };
}
