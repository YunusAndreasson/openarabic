/**
 * Voice model availability — Qwen3-ASR with a Parakeet fallback.
 *
 * This module owns ONE question: are the model's bytes present, and if not, are
 * they on their way? It knows nothing about `voiceEnabled`, nothing about the
 * recognizer engine, and nothing about React.
 *
 * WHY IT IS A MODULE AND NOT A HOOK
 * =================================
 * The download has to outlive every component that starts it. Before this split,
 * download and engine-load were one effect in `useSherpaStt` keyed on
 * `voiceEnabled`, and its cleanup called `abortController.abort()` — which for a
 * sherpa download means `task.stop()` (the native transfer is cancelled and the
 * partial file discarded) AND `unlink(statePath)` (the resume record is deleted).
 * A provider remount, a Fast Refresh, or the learner toggling the setting threw
 * away up to 103 MB with no way to resume it. Module state has no cleanup, which
 * is precisely the property wanted here.
 *
 * Never pass a lifecycle signal to Sherpa. Qwen's downloader supports a
 * resumable pause on network change and is owned by this store.
 *
 * The transfer itself is an OS background task (the sherpa SDK downloads through
 * `@kesha-antonov/react-native-background-downloader`), so it survives the app
 * being backgrounded and, on iOS, the app being terminated while suspended. In
 * that last case the JS `done` handler never runs in that process; the next
 * launch reattaches via the library's `getIncompleteDownloads`/`resumeDownload`
 * path inside `ensureModel`. That is why `requestVoiceModel()` probes the disk at
 * startup and `resumeVoiceModel()` on resume, and why both are safe to call again.
 *
 * The snapshot reaches React through `useSyncExternalStore` (see
 * `hooks/voice/useVoiceModel.ts`) and never through a getter called in render:
 * the React Compiler treats a module read as pure and caches it for the
 * component's lifetime, which would freeze "Preparing voice… 4%" forever. The
 * same trap is documented on `ReviewDiagSnapshot` in `utils/reviewDiagnostics.ts`.
 */
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import {
  DocumentDirectoryPath,
  exists,
  getFSInfo,
  hash,
  mkdir,
  stat,
} from '@dr.pogodin/react-native-fs';
import { Platform } from 'react-native';
import {
  ModelCategory,
  deleteModel,
  ensureModel,
  getModelPath,
  refreshModels,
  type Progress,
} from 'react-native-sherpa-onnx/download';

import { ANALYTICS_EVENTS } from '@/constants/analytics';
import {
  PARAKEET_ARTIFACTS,
  PARAKEET_MODEL_ID,
  QWEN_MODEL_ID,
  VOICE_DOWNLOAD_MB,
} from '@/constants/voiceModel';
import {
  cachedQwen,
  canLoadQwen,
  downloadQwen,
  qwenFiles,
  qwenSource,
  removeQwen,
  type LocalQwen,
} from '@/services/qwenVoice';
import { analytics } from '@/services/analytics';
import { createExternalStore } from '@/utils/createExternalStore';
import { voiceBreadcrumb } from '@/utils/errorHandling';
import { toError } from '@/utils/toError';

export type VoiceModelState =
  /** Not probed yet this app run. */
  | 'unknown'
  /** Probed, not on disk, nothing running. */
  | 'absent'
  /** Wanted, but the connection is metered and there is no cellular consent. */
  | 'waiting-wifi'
  | 'downloading'
  | 'extracting'
  | 'ready'
  | 'failed';

/**
 * Why a fetch failed, in the only terms the UI can act on differently.
 *
 * `disk-space` exists because the library throws `Insufficient disk space: …`
 * and the app rendered that as "Try again later" — advice that can never work,
 * since waiting does not free disk. It also must not retry until there is room:
 * a retry loop against a full disk is pure battery burn.
 */
export type VoiceModelErrorKind = 'disk-space' | 'network' | 'unknown-model' | 'unknown';

export interface VoiceModelSnapshot {
  readonly state: VoiceModelState;
  /** 0..1, monotonic within an attempt. See PROGRESS_BANDS. */
  readonly progress: number;
  /** Non-null iff `state === 'ready'`. */
  readonly localPath: string | null;
  readonly qwen?: LocalQwen | null;
  readonly error: string | null;
  readonly errorKind: VoiceModelErrorKind | null;
}

export type VoiceModelRequestReason = 'prefetch' | 'session' | 'user';

/**
 * Disjoint progress bands.
 *
 * The library emits `percent` 0→100 for `phase: 'downloading'` and then 0→100
 * again for `phase: 'extracting'`. Mapping both onto the same 0..1 made the bar
 * sweep twice and visibly reset — invisible on a Settings row nobody watches,
 * but a reset to 4% in the middle of a review session reads as a failure. The
 * last sliver is left for the engine warm-up so "100%" means usable, not
 * "downloaded but still 3 seconds from working".
 */
const PROGRESS_BANDS = {
  downloadStart: 0,
  downloadEnd: 0.9,
  extractEnd: 0.99,
} as const;

const INITIAL_SNAPSHOT: VoiceModelSnapshot = {
  qwen: null,
  state: 'unknown',
  progress: 0,
  localPath: null,
  error: null,
  errorKind: null,
};

/** `let` only so the test seam can start every suite from a clean store. */
let store = createExternalStore(INITIAL_SNAPSHOT);

/**
 * The dedupe. The sherpa library does NOT dedupe: two concurrent
 * `ensureModel` calls for the same id both write the same state file
 * and both create a download task with the same id against the same
 * destination, where the second silently overwrites the first in the native
 * task map. Prefetch and session-start can easily race, so every caller joins
 * one promise.
 */
let inFlight: Promise<VoiceModelSnapshot> | null = null;
let diskProbe: Promise<VoiceModelSnapshot> | null = null;

/** Sticky for the app run once the learner accepts the cellular cost. */
let meteredAllowed = false;

/** Lazily attached, and only while something is actually waiting for Wi-Fi. */
let netInfoUnsubscribe: (() => void) | null = null;

// Keep the verified legacy model available during a background upgrade.
let held = false;
let staged: LocalQwen | null = null;
let skipQwen = false;
let transfer: AbortController | null = null;
let removing = false;
let prefetchPaused = false;

// An explicit opt-out can pause a resumable Qwen transfer. Screen unmounts
// never call this and Sherpa's destructive cancel API is never used.
export function pauseVoicePrefetch() {
  prefetchPaused = true;
  meteredAllowed = false;
  stopWaitingForWifi();
  transfer?.abort();
}

// A deletion can begin while a network or filesystem operation awaits.
function isRemoving() {
  return removing;
}

function publishQwen(model: LocalQwen) {
  if (skipQwen || removing) return;
  if (held && store.get().state === 'ready' && !store.get().qwen) {
    staged = model;
    return;
  }
  staged = null;
  emit({
    ...INITIAL_SNAPSHOT,
    state: 'ready',
    progress: 1,
    localPath: model.modelPath,
    qwen: model,
  });
}

export function holdVoiceModel(value: boolean) {
  held = value;
  if (!held && staged) publishQwen(staged);
}

export async function fallbackToParakeet(model: LocalQwen) {
  if (store.get().qwen !== model || removing) return;
  skipQwen = true;
  staged = null;
  emit({ ...INITIAL_SNAPSHOT, state: 'unknown' });
  await inFlight;
  if (!isRemoving() && !prefetchPaused) await requestVoiceModel({ reason: 'session' });
}

async function hasIntactArtifacts(localPath: string): Promise<boolean> {
  try {
    for (const [file, sha256] of Object.entries(PARAKEET_ARTIFACTS)) {
      if ((await hash(`${localPath}/${file}`, 'sha256')) !== sha256) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function removeCorruptModel(): Promise<void> {
  voiceBreadcrumb('voice.model.integrity.failed', undefined, 'warning');
  await deleteModel(ModelCategory.Stt, PARAKEET_MODEL_ID);
}

function emit(next: Partial<VoiceModelSnapshot>): void {
  store.update(current => ({ ...current, ...next }));
}

/** Stable reference between changes — a fresh object per call would spin `useSyncExternalStore`. */
export function getVoiceModelSnapshot(): VoiceModelSnapshot {
  return store.get();
}

export function subscribeVoiceModel(listener: () => void): () => void {
  return store.subscribe(listener);
}

/**
 * Unmetered means "the learner is not paying per byte".
 *
 * Checked through `isConnectionExpensive` rather than `type === 'wifi'` alone
 * because an iOS Personal Hotspot reports `wifi` while costing cellular data.
 * `details` is `null` on every disconnected state, so it can never be assumed.
 */
function isUnmetered(state: NetInfoState): boolean {
  if (!state.isConnected) return false;
  // Narrowing to the two connected wired/wireless states is also what makes
  // `details` non-null below — it is `null` on every disconnected state.
  if (state.type !== 'wifi' && state.type !== 'ethernet') return false;
  return !state.details.isConnectionExpensive;
}

function classifyError(error: unknown): VoiceModelErrorKind {
  const { message } = toError(error);
  if (/insufficient disk space|enospc|no space left/i.test(message)) return 'disk-space';
  if (/unknown model id/i.test(message)) return 'unknown-model';
  if (/network|timeout|econn|fetch|socket/i.test(message)) return 'network';
  return 'unknown';
}

/**
 * Keep 103 MB of re-downloadable data out of the learner's iCloud backup.
 *
 * The sherpa SDK writes into `Documents`, which iOS backs up by default. Apple's
 * Data Storage Guidelines treat backing up re-creatable data as grounds for
 * rejection, and it silently eats the user's iCloud quota. `mkdir` uses
 * `createDirectoryAtPath:withIntermediateDirectories:YES` and then sets the
 * resource value, so this is safe to call whether or not the directory exists —
 * but it must run before the SDK's own `mkdir`, hence the call site at the top
 * of every fetch. Best-effort: failing to set a backup flag must never stop a
 * download.
 */
async function excludeModelDirFromBackup(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    await mkdir(`${DocumentDirectoryPath}/sherpa-onnx`, {
      NSURLIsExcludedFromBackupKey: true,
    });
  } catch {
    // A model that is backed up still works. Never block the fetch on this.
  }
}

function stopWaitingForWifi(): void {
  netInfoUnsubscribe?.();
  netInfoUnsubscribe = null;
}

/**
 * Retry the moment an unmetered connection appears, rather than only at the next
 * app launch. Attached lazily so a device that is always on Wi-Fi never holds a
 * listener at all.
 */
function waitForWifi(reason: VoiceModelRequestReason): void {
  if (netInfoUnsubscribe || prefetchPaused) return;
  netInfoUnsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
    if (!isUnmetered(state)) return;
    stopWaitingForWifi();
    void requestVoiceModel({ reason });
  });
}

/**
 * Verify the extracted model. The library's ready marker survives damaged
 * files, and native ONNX initialization can abort on malformed graphs.
 * Safe to call on every launch and every foreground resume.
 */
export function probeVoiceModel(): Promise<VoiceModelSnapshot> {
  if (diskProbe) return diskProbe;
  diskProbe = inspectModelOnDisk().finally(() => {
    diskProbe = null;
  });
  return diskProbe;
}

async function inspectModelOnDisk(): Promise<VoiceModelSnapshot> {
  const before = store.get();
  if (before.state === 'downloading' || before.state === 'extracting') return before;
  if (before.qwen || staged || removing || transfer) return before;
  if (!skipQwen) {
    const source = qwenSource();
    if (source) {
      try {
        if (await canLoadQwen(source)) {
          const cached = await cachedQwen(source);
          if (store.get() !== before || isRemoving()) return store.get();
          if (cached) {
            publishQwen(cached);
            return store.get();
          }
        } else skipQwen = true;
      } catch {
        skipQwen = true;
      }
    }
  }
  try {
    const localPath = await getModelPath(ModelCategory.Stt, PARAKEET_MODEL_ID);
    const intact = localPath ? await hasIntactArtifacts(localPath) : false;
    // A download or deletion can finish while the filesystem probe is pending.
    if (store.get() !== before) return store.get();
    if (localPath && intact) {
      if (before.state === 'ready' && before.localPath === localPath) return before;
      emit({ state: 'ready', progress: 1, localPath, error: null, errorKind: null });
    } else if (localPath) {
      emit({ ...INITIAL_SNAPSHOT, state: 'absent' });
      try {
        await removeCorruptModel();
      } catch (error) {
        emit({
          ...INITIAL_SNAPSHOT,
          state: 'failed',
          error: toError(error).message,
          errorKind: 'unknown',
        });
      }
    } else if (before.state === 'unknown' || before.state === 'ready') {
      emit({ ...INITIAL_SNAPSHOT, state: 'absent' });
    }
  } catch {
    // A failed probe supplies no new information about the files on disk.
  }
  return store.get();
}

/** Room for the archive and for the files that come out of it. */
const PARAKEET_ROOM_BYTES = 250_000_000;

async function hasRoomForParakeet(): Promise<boolean> {
  try {
    return (await getFSInfo()).freeSpace >= PARAKEET_ROOM_BYTES;
  } catch {
    // Not knowing is no reason to hold the download back.
    return true;
  }
}

async function fetchParakeet(onProgress?: (progress: Progress) => void) {
  // Ours, because the SDK's own check is a stub that always finds 10 GB free: a
  // full phone downloaded until the disk gave out.
  if (!(await hasRoomForParakeet())) throw new Error('Insufficient disk space for Parakeet');
  await excludeModelDirFromBackup();
  let model;
  try {
    model = await ensureModel(ModelCategory.Stt, PARAKEET_MODEL_ID, {
      deleteArchiveAfterExtract: true,
      onProgress,
    });
  } catch (first) {
    // The registry is read from an on-disk cache that is never populated on
    // a fresh install, so the FIRST ever fetch always reads a valid id as
    // "Unknown model id". Refresh from the GitHub release listing and retry
    // once. This is also the app's one hard external dependency.
    if (classifyError(first) !== 'unknown-model') throw first;
    await refreshModels(ModelCategory.Stt);
    model = await ensureModel(ModelCategory.Stt, PARAKEET_MODEL_ID, {
      deleteArchiveAfterExtract: true,
      onProgress,
    });
  }

  if (!(await hasIntactArtifacts(model.localPath))) {
    await removeCorruptModel();
    throw new Error('Downloaded voice model failed integrity validation');
  }
  return model;
}

// The development comparison needs Parakeet even when the primary is Qwen.
// Never publish its path as the active model or pass a .pte file to Sherpa.
export async function parakeetForBenchmark() {
  await inFlight;
  const path = await getModelPath(ModelCategory.Stt, PARAKEET_MODEL_ID);
  if (path && (await hasIntactArtifacts(path))) return path;
  if (!isUnmetered(await NetInfo.fetch())) throw new Error('Download Parakeet on Wi-Fi first.');
  return (await fetchParakeet()).localPath;
}

/**
 * Make the model present. Idempotent, deduped, and safe to call from anywhere.
 *
 * Resolves with the snapshot rather than throwing: every caller here is
 * best-effort background work, and the failure is already published to the store
 * where the UI reads it.
 */
export function requestVoiceModel(opts: {
  reason: VoiceModelRequestReason;
}): Promise<VoiceModelSnapshot> {
  if (prefetchPaused) {
    prefetchPaused = false;
    if (inFlight)
      return inFlight.then(() => (prefetchPaused ? store.get() : requestVoiceModel(opts)));
  }
  if (inFlight) return inFlight;
  const current = store.get();
  if (
    removing ||
    staged ||
    current.qwen ||
    (current.state === 'ready' && (skipQwen || !qwenSource()))
  )
    return Promise.resolve(current);

  const run = async (): Promise<VoiceModelSnapshot> => {
    const already = await probeVoiceModel();
    const upgrading = already.state === 'ready';
    const source = skipQwen ? null : qwenSource();
    if (removing || staged || already.qwen || (upgrading && !source)) return already;

    const net = await NetInfo.fetch();
    if (isRemoving() || prefetchPaused) return store.get();
    if (!netInfoUnsubscribe && (upgrading || !meteredAllowed) && !isUnmetered(net)) {
      void analytics.track(ANALYTICS_EVENTS.VOICE_DOWNLOAD_DEFERRED, {
        modelId: source ? QWEN_MODEL_ID : PARAKEET_MODEL_ID,
        upgrading,
        reason: net.isConnected ? 'metered' : 'offline',
        trigger: opts.reason,
      });
    }
    if (upgrading && !isUnmetered(net)) {
      waitForWifi(opts.reason);
      return store.get();
    }
    if (!meteredAllowed && !isUnmetered(net)) {
      emit({ state: 'waiting-wifi', error: null, errorKind: null });
      voiceBreadcrumb('voice.model.fetch.deferred', {
        reason: net.isConnected ? 'metered' : 'offline',
        networkType: net.type,
        trigger: opts.reason,
      });
      waitForWifi(opts.reason);
      return store.get();
    }

    stopWaitingForWifi();
    function startDownload(modelId: string) {
      const start = Date.now();
      const details = { modelId, upgrading, trigger: opts.reason, metered: !isUnmetered(net) };
      void analytics.track(ANALYTICS_EVENTS.VOICE_DOWNLOAD_STARTED, details);
      return (outcome: 'completed' | 'paused' | 'failed') => {
        void analytics.track(ANALYTICS_EVENTS.VOICE_DOWNLOAD_FINISHED, {
          ...details,
          outcome,
          durationMs: Date.now() - start,
        });
      };
    }
    if (source) {
      const controller = new AbortController();
      transfer = controller;
      if (!upgrading) emit({ ...INITIAL_SNAPSHOT, state: 'downloading' });
      // A Wi-Fi handover must not silently spend cellular data. ExecuTorch
      // pauses its native task on abort, preserving partial bytes for resume.
      const monitor =
        upgrading || !meteredAllowed
          ? NetInfo.addEventListener(state => {
              if (!isUnmetered(state)) controller.abort();
            })
          : null;
      const finish = startDownload(QWEN_MODEL_ID);
      try {
        const model = await downloadQwen(source, controller.signal, fraction => {
          if (upgrading || controller.signal.aborted) return;
          const progress = Math.min(0.99, Math.round(fraction * 100) / 100);
          if (progress > store.get().progress) emit({ progress });
        });
        finish('completed');
        publishQwen(model);
        return store.get();
      } catch (error) {
        finish(controller.signal.aborted ? 'paused' : 'failed');
        if (isRemoving()) return store.get();
        if (controller.signal.aborted) {
          if (!upgrading) emit({ ...INITIAL_SNAPSHOT, state: 'waiting-wifi' });
          waitForWifi(opts.reason);
          return store.get();
        }
        // Stop any sibling file still transferring after a failed download.
        controller.abort();
        const errorKind = classifyError(error);
        void analytics.track(ANALYTICS_EVENTS.VOICE_MODEL_FAILED, {
          modelId: QWEN_MODEL_ID,
          errorKind,
          trigger: opts.reason,
          upgrading,
        });
        voiceBreadcrumb(
          'voice.qwen.fetch.failed',
          { errorKind, modelId: QWEN_MODEL_ID },
          'warning',
        );
        skipQwen = true;
        if (!upgrading && !meteredAllowed && !isUnmetered(await NetInfo.fetch())) {
          emit({ ...INITIAL_SNAPSHOT, state: 'waiting-wifi' });
          waitForWifi(opts.reason);
          return store.get();
        }
        if (upgrading) return store.get();
      } finally {
        monitor?.();
        transfer = null;
      }
    }
    emit({ state: 'downloading', progress: 0, error: null, errorKind: null });
    voiceBreadcrumb('voice.model.fetch.start', {
      trigger: opts.reason,
      networkType: net.type,
      overMetered: meteredAllowed && !isUnmetered(net),
    });

    const startedAt = Date.now();
    const onProgress = (progress: Progress): void => {
      const fraction = Math.max(0, Math.min(1, progress.percent / 100));
      const extracting = progress.phase !== 'downloading';
      const banded = extracting
        ? PROGRESS_BANDS.downloadEnd +
          fraction * (PROGRESS_BANDS.extractEnd - PROGRESS_BANDS.downloadEnd)
        : PROGRESS_BANDS.downloadStart +
          fraction * (PROGRESS_BANDS.downloadEnd - PROGRESS_BANDS.downloadStart);
      const state = extracting ? 'extracting' : 'downloading';
      // Every consumer renders a whole percentage. Native downloaders can emit
      // many callbacks inside that same visible percent; publishing each one
      // invalidates every useSyncExternalStore subscriber for no UI change.
      // Store the visible precision so snapshot identity also stays stable.
      const shown = store.get();
      const visibleProgress = Math.round(Math.max(shown.progress, banded) * 100) / 100;
      if (shown.state === state && shown.progress === visibleProgress) return;
      emit({
        state,
        // Monotonic: the two phases each count 0→100, and a bar that goes
        // backwards reads as a failure even when nothing is wrong.
        progress: visibleProgress,
      });
    };

    // NOTE: no `signal`. See the file header — passing one makes an unmount
    // destroy the download and its resume state.
    const finish = startDownload(PARAKEET_MODEL_ID);
    try {
      const model = await fetchParakeet(onProgress);
      finish('completed');
      emit({
        state: 'ready',
        progress: 1,
        localPath: model.localPath,
        error: null,
        errorKind: null,
      });
      voiceBreadcrumb('voice.model.fetch.ready', { durationMs: Date.now() - startedAt });
      return store.get();
    } catch (error) {
      finish('failed');
      const errorKind = classifyError(error);
      const { message } = toError(error);
      emit({ state: 'failed', error: message, errorKind });
      // `errorKind`, not the message: free text stays out of Mixpanel.
      void analytics.track(ANALYTICS_EVENTS.VOICE_MODEL_FAILED, {
        modelId: PARAKEET_MODEL_ID,
        errorKind,
        trigger: opts.reason,
      });
      voiceBreadcrumb('voice.model.fetch.failed', { errorKind, message }, 'warning');
      // Another network does not empty a full disk: that waits for `resumeVoiceModel`.
      if (errorKind !== 'disk-space') waitForWifi(opts.reason);
      return store.get();
    }
  };

  inFlight = run()
    .catch((error: unknown) => {
      if (store.get().state !== 'ready' && !isRemoving()) {
        emit({
          ...INITIAL_SNAPSHOT,
          state: 'failed',
          error: toError(error).message,
          errorKind: classifyError(error),
        });
      }
      return store.get();
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Back in the app: look at the disk again, since a transfer can finish while the
 * app is away.
 *
 * After a failure this is also the learner's retry, as no screen has a button for
 * it: they have freed the storage Settings asked for, or the server is up again.
 * Any other failure may only show once everything has been downloaded, so it waits
 * for the network to change or the next launch.
 */
export async function resumeVoiceModel(): Promise<void> {
  const { state, errorKind } = await probeVoiceModel();
  if (state !== 'failed') return;
  const worthTrying =
    errorKind === 'disk-space' ? await hasRoomForParakeet() : errorKind === 'network';
  // Voice can be turned off while this looks, and a request would undo that.
  if (worthTrying && !prefetchPaused) await requestVoiceModel({ reason: 'prefetch' });
}

/**
 * The cellular escape hatch, from the review screen's "Download over cellular".
 *
 * Deliberately does NOT touch the downloader's native `allowsCellularAccess`
 * config: on iOS mutating that recreates the URLSession and kills any in-flight
 * task. The Wi-Fi policy is entirely ours, enforced before the library is called.
 */
export function allowMeteredVoiceModelDownload(): Promise<VoiceModelSnapshot> {
  meteredAllowed = true;
  stopWaitingForWifi();
  return requestVoiceModel({ reason: 'user' });
}

/** What turning voice on would download on this device, in MB. */
export function voiceDownloadMegabytes(): number {
  return !skipQwen && qwenSource() ? VOICE_DOWNLOAD_MB.QWEN : VOICE_DOWNLOAD_MB.PARAKEET;
}

/**
 * Bytes the voice models hold on this device, a paused download included.
 *
 * Read from the files, not the snapshot: with voice off nothing probes the disk,
 * and the models are still there taking up room. Never rejects.
 */
export async function voiceModelBytes(): Promise<number> {
  const sizeOf = async (path: string) => ((await exists(path)) ? (await stat(path)).size : 0);
  try {
    const parakeet = await getModelPath(ModelCategory.Stt, PARAKEET_MODEL_ID);
    const paths = [
      ...qwenFiles(),
      ...(parakeet ? Object.keys(PARAKEET_ARTIFACTS).map(file => `${parakeet}/${file}`) : []),
    ];
    const sizes = await Promise.all(paths.map(sizeOf));
    return sizes.reduce((total, size) => total + size, 0);
  } catch {
    return 0;
  }
}

// Explicit removal also cancels a staged upgrade. Never delete the shared FSMN.
export async function deleteVoiceModel(): Promise<void> {
  stopWaitingForWifi();
  removing = true;
  staged = null;
  transfer?.abort();
  try {
    await inFlight;
    await removeQwen();
    await deleteModel(ModelCategory.Stt, PARAKEET_MODEL_ID);
    skipQwen = false;
    meteredAllowed = false;
    emit({ ...INITIAL_SNAPSHOT, state: 'absent' });
  } catch (error) {
    emit({
      ...INITIAL_SNAPSHOT,
      state: 'failed',
      error: toError(error).message,
      errorKind: classifyError(error),
    });
    voiceBreadcrumb('voice.model.remove.failed', undefined, 'warning');
  } finally {
    removing = false;
  }
}

/** Test seam — module state is deliberately process-wide, so suites must reset it. */
export function __resetVoiceModelStoreForTests(): void {
  stopWaitingForWifi();
  prefetchPaused = false;
  held = false;
  staged = null;
  skipQwen = false;
  transfer = null;
  removing = false;
  store = createExternalStore(INITIAL_SNAPSHOT);
  inFlight = null;
  diskProbe = null;
  meteredAllowed = false;
}
