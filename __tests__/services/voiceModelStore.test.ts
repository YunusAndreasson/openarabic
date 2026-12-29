/**
 * The voice model download service.
 *
 * Every test here corresponds to a way the previous implementation lost a
 * ~103 MB download or lied to the learner about why it had not arrived.
 */
import {
  createNetInfoStateMock,
  installNetInfoMock,
  installSherpaMocks,
} from '../helpers/serviceMocks';

import {
  __resetVoiceModelStoreForTests,
  allowMeteredVoiceModelDownload,
  deleteVoiceModel,
  getVoiceModelSnapshot,
  holdVoiceModel,
  fallbackToParakeet,
  pauseVoicePrefetch,
  probeVoiceModel,
  requestVoiceModel,
  subscribeVoiceModel,
} from '@/services/voiceModelStore';
import * as qwen from '@/services/qwenVoice';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { PARAKEET_ARTIFACTS } from '@/constants/voiceModel';
import { analytics } from '@/services/analytics';
import { hash } from '@dr.pogodin/react-native-fs';

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn().mockResolvedValue(undefined) },
}));

describe('voiceModelStore', () => {
  let sherpa: ReturnType<typeof installSherpaMocks>;
  let net: ReturnType<typeof installNetInfoMock>;

  beforeEach(() => {
    // Implementations must be armed per test: `resetMocks: true` wipes anything
    // the manual mocks set at module scope.
    sherpa = installSherpaMocks();
    net = installNetInfoMock(createNetInfoStateMock(true));
    jest
      .mocked(hash)
      .mockImplementation(
        async path =>
          Object.entries(PARAKEET_ARTIFACTS).find(([file]) => path.endsWith(`/${file}`))?.[1] ?? '',
      );
    __resetVoiceModelStoreForTests();
  });

  describe('Qwen upgrade', () => {
    const local: qwen.LocalQwen = {
      name: 'qwen3-asr',
      modelPath: '/qwen.pte',
      tokenizerPath: '/tokens.json',
      vadModel: {
        modelPath: '/fsmn.pte',
        defaultOptions: {
          speechThreshold: 0.6,
          minSpeechDurationMs: 250,
          minSilenceDurationMs: 100,
          speechPadMs: 30,
          mergeGapMs: 0,
        },
      },
    };
    beforeEach(() => {
      jest.spyOn(qwen, 'qwenSource').mockReturnValue({
        local,
        remote: local,
        api: jest.requireMock<typeof import('react-native-executorch')>('react-native-executorch'),
      });
      jest.spyOn(qwen, 'canLoadQwen').mockResolvedValue(true);
      jest.spyOn(qwen, 'cachedQwen').mockResolvedValue(null);
      jest.spyOn(qwen, 'downloadQwen').mockResolvedValue(local);
      jest.spyOn(qwen, 'removeQwen').mockResolvedValue(undefined);
    });
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('prefetches Qwen once without also fetching Parakeet', async () => {
      await Promise.all([
        requestVoiceModel({ reason: 'prefetch' }),
        requestVoiceModel({ reason: 'session' }),
      ]);
      expect(getVoiceModelSnapshot().qwen).toBe(local);
      expect(qwen.downloadQwen).toHaveBeenCalledTimes(1);
      expect(analytics.track).toHaveBeenCalledWith(
        ANALYTICS_EVENTS.VOICE_DOWNLOAD_STARTED,
        expect.objectContaining({ upgrading: false, trigger: 'prefetch' }),
      );
      expect(analytics.track).toHaveBeenCalledWith(
        ANALYTICS_EVENTS.VOICE_DOWNLOAD_FINISHED,
        expect.objectContaining({ outcome: 'completed', durationMs: expect.any(Number) }),
      );
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });

    it('retains the installed recognizer through an open review and restores it on load failure', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/old');
      holdVoiceModel(true);
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot()).toMatchObject({ state: 'ready', localPath: '/old' });
      holdVoiceModel(false);
      expect(getVoiceModelSnapshot().qwen).toBe(local);
      await fallbackToParakeet(local);
      expect(getVoiceModelSnapshot()).toMatchObject({
        state: 'ready',
        localPath: '/old',
        qwen: null,
      });
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
      expect(sherpa.download.deleteModel).not.toHaveBeenCalled();
    });

    it('keeps offline Parakeet ready and waits for unmetered Wi-Fi to upgrade', async () => {
      net = installNetInfoMock(createNetInfoStateMock(false));
      sherpa.download.getModelPath.mockResolvedValue('/old');
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot()).toMatchObject({ state: 'ready', localPath: '/old' });
      expect(qwen.downloadQwen).not.toHaveBeenCalled();
      net.transitionTo(createNetInfoStateMock(true));
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot().qwen).toBe(local);
    });

    it('keeps the previous engine if the new download fails', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/old');
      jest.mocked(qwen.downloadQwen).mockRejectedValue(new Error('Insufficient disk space'));
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot()).toMatchObject({ state: 'ready', localPath: '/old' });
    });

    it('never retries a native load interrupted by process death', async () => {
      jest.mocked(qwen.canLoadQwen).mockResolvedValue(false);
      await requestVoiceModel({ reason: 'prefetch' });
      expect(qwen.downloadQwen).not.toHaveBeenCalled();
      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(1);
    });

    it('uses the verified cached Qwen model offline', async () => {
      net = installNetInfoMock(createNetInfoStateMock(false));
      jest.mocked(qwen.cachedQwen).mockResolvedValue(local);
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot().qwen).toBe(local);
      expect(qwen.downloadQwen).not.toHaveBeenCalled();
    });

    it('cancels the Wi-Fi wait on sign out or opt-out', async () => {
      net = installNetInfoMock(createNetInfoStateMock(false));
      await requestVoiceModel({ reason: 'prefetch' });
      pauseVoicePrefetch();
      expect(net.listenerCount()).toBe(0);
    });

    it('prevents a staged model from returning after explicit removal', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/old');
      holdVoiceModel(true);
      await requestVoiceModel({ reason: 'prefetch' });
      await deleteVoiceModel();
      holdVoiceModel(false);
      expect(getVoiceModelSnapshot().state).toBe('absent');
      expect(qwen.removeQwen).toHaveBeenCalledTimes(1);
    });
  });

  it('removes a damaged cache even when the library reports it ready', async () => {
    sherpa.download.getModelPath.mockResolvedValue('/mock/model/path');
    jest.mocked(hash).mockResolvedValueOnce('changed-encoder');

    const snapshot = await probeVoiceModel();

    expect(snapshot).toMatchObject({ state: 'absent', localPath: null });
    expect(sherpa.download.deleteModel).toHaveBeenCalledTimes(1);
  });

  it('does not report a damaged download as ready', async () => {
    jest.mocked(hash).mockRejectedValueOnce(new Error('Missing encoder'));

    const snapshot = await requestVoiceModel({ reason: 'user' });

    expect(snapshot).toMatchObject({ state: 'failed', localPath: null });
    expect(sherpa.download.deleteModel).toHaveBeenCalledTimes(1);
  });

  describe('deduping concurrent requests', () => {
    it('runs one fetch for two concurrent callers', async () => {
      // The library does NOT dedupe: two ensureModel calls for the
      // same id both write the same state file and both create a download task
      // with the same id, where the second silently overwrites the first.
      // Prefetch and session-start race easily, so the service has to.
      let release: (value: { localPath: string }) => void = () => {};
      sherpa.download.ensureModel.mockReturnValue(
        new Promise<{ localPath: string }>(resolve => {
          release = resolve;
        }),
      );

      const first = requestVoiceModel({ reason: 'prefetch' });
      const second = requestVoiceModel({ reason: 'session' });

      await Promise.resolve();
      release({ localPath: '/mock/model/path' });
      const [a, b] = await Promise.all([first, second]);

      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(1);
      expect(a.state).toBe('ready');
      expect(b.state).toBe('ready');
    });

    it('short-circuits once the model is ready', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/mock/model/path');
      await requestVoiceModel({ reason: 'prefetch' });
      sherpa.download.ensureModel.mockClear();

      await requestVoiceModel({ reason: 'session' });
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });
  });

  describe('the no-abort invariant', () => {
    it('never passes an AbortSignal to the library', async () => {
      // STRUCTURAL ON PURPOSE. Aborting a sherpa download calls task.stop() AND
      // unlinks the resume state file, so a signal wired to a React lifecycle
      // throws away up to 103 MB whenever a component unmounts. That is the
      // exact bug this service exists to remove; this test is the guard against
      // someone reintroducing it.
      await requestVoiceModel({ reason: 'prefetch' });

      const options = sherpa.download.ensureModel.mock.calls[0]?.[2] as
        Record<string, unknown> | undefined;
      expect(options).toBeDefined();
      expect(options).not.toHaveProperty('signal');
    });
  });

  describe('the Wi-Fi gate', () => {
    it('defers on cellular and does not touch the library', async () => {
      net = installNetInfoMock(createNetInfoStateMock(true, { type: 'cellular' }));

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });

      expect(snapshot.state).toBe('waiting-wifi');
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });

    it('treats a metered Wi-Fi hotspot as cellular', async () => {
      // An iOS Personal Hotspot reports type 'wifi' while costing cellular
      // data, so `type` alone is not the question.
      net = installNetInfoMock(createNetInfoStateMock(true, { isConnectionExpensive: true }));

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });

      expect(snapshot.state).toBe('waiting-wifi');
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });

    it('defers when offline', async () => {
      net = installNetInfoMock(createNetInfoStateMock(false));

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });

      expect(snapshot.state).toBe('waiting-wifi');
    });

    it('starts as soon as Wi-Fi appears, without waiting for a relaunch', async () => {
      net = installNetInfoMock(createNetInfoStateMock(true, { type: 'cellular' }));
      await requestVoiceModel({ reason: 'prefetch' });
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();

      net.transitionTo(createNetInfoStateMock(true));
      await new Promise(process.nextTick);

      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(1);
      expect(getVoiceModelSnapshot().state).toBe('ready');
    });

    it('downloads immediately on cellular once the learner opts in', async () => {
      net = installNetInfoMock(createNetInfoStateMock(true, { type: 'cellular' }));
      await requestVoiceModel({ reason: 'prefetch' });

      const snapshot = await allowMeteredVoiceModelDownload();

      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(1);
      expect(snapshot.state).toBe('ready');
    });
  });

  describe('error classification', () => {
    it('reports a full disk as disk-space and does not auto-retry on Wi-Fi', async () => {
      // "Try again later" was the old message, and it is advice that can never
      // work: waiting frees nothing. Retrying on every connection change would
      // also burn battery against a failure that cannot succeed.
      sherpa.download.ensureModel.mockRejectedValue(
        new Error('Insufficient disk space. Available: 0.05GB, Required: 0.12GB'),
      );

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });
      expect(snapshot.state).toBe('failed');
      expect(snapshot.errorKind).toBe('disk-space');

      sherpa.download.ensureModel.mockClear();
      net.emit(createNetInfoStateMock(true));
      await new Promise(process.nextTick);
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });

    it('classifies a transport failure as network and retries when Wi-Fi returns', async () => {
      sherpa.download.ensureModel.mockRejectedValueOnce(new Error('Network request failed'));

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });
      expect(snapshot.state).toBe('failed');
      expect(snapshot.errorKind).toBe('network');

      sherpa.download.ensureModel.mockResolvedValue({ localPath: '/mock/model/path' });
      net.emit(createNetInfoStateMock(true));
      await new Promise(process.nextTick);

      expect(getVoiceModelSnapshot().state).toBe('ready');
    });

    it('retries after an explicit retry even when a full disk blocked it', async () => {
      sherpa.download.ensureModel.mockRejectedValueOnce(
        new Error('Insufficient disk space. Available: 0.05GB, Required: 0.12GB'),
      );
      await requestVoiceModel({ reason: 'prefetch' });

      sherpa.download.ensureModel.mockResolvedValue({ localPath: '/mock/model/path' });
      const snapshot = await requestVoiceModel({ reason: 'user' });

      expect(snapshot.state).toBe('ready');
    });
  });

  describe('the first-ever fetch', () => {
    it('refreshes the registry and retries once on "Unknown model id"', async () => {
      // The registry is read from an on-disk cache that a fresh install has
      // never populated, so the FIRST fetch always reads a valid id as unknown.
      sherpa.download.ensureModel
        .mockRejectedValueOnce(new Error('Unknown model id: sherpa-onnx-nemo-parakeet'))
        .mockResolvedValueOnce({ localPath: '/mock/model/path' });

      const snapshot = await requestVoiceModel({ reason: 'prefetch' });

      expect(sherpa.download.refreshModels).toHaveBeenCalledTimes(1);
      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(2);
      expect(snapshot.state).toBe('ready');
    });

    it('does not refresh the registry for an unrelated failure', async () => {
      sherpa.download.ensureModel.mockRejectedValue(new Error('Network request failed'));

      await requestVoiceModel({ reason: 'prefetch' });

      expect(sherpa.download.refreshModels).not.toHaveBeenCalled();
    });
  });

  describe('progress reporting', () => {
    it('publishes at most once per visible percentage during a noisy download', async () => {
      const listener = jest.fn();
      subscribeVoiceModel(listener);

      sherpa.download.ensureModel.mockImplementation(
        async (
          _category: string,
          _id: string,
          options: { onProgress?: (p: { percent: number; phase: string }) => void },
        ) => {
          for (let tenth = 0; tenth <= 1000; tenth++) {
            options.onProgress?.({ percent: tenth / 10, phase: 'downloading' });
          }
          return { localPath: '/mock/model/path' };
        },
      );

      await requestVoiceModel({ reason: 'prefetch' });

      // Probe `absent`, initial `downloading`, 90 visible download-band changes,
      // then `ready`. Raw native callbacks must not become 1001 React updates.
      expect(listener).toHaveBeenCalledTimes(93);
    });

    it('never goes backwards across the download/extract phase change', async () => {
      // The library counts 0→100 for the download and then 0→100 again for the
      // extract. Mapping both onto one bar made it visibly reset, which reads as
      // a failure mid-session even though nothing is wrong.
      const seen: number[] = [];
      subscribeVoiceModel(() => {
        seen.push(getVoiceModelSnapshot().progress);
      });

      sherpa.download.ensureModel.mockImplementation(
        async (
          _category: string,
          _id: string,
          options: { onProgress?: (p: { percent: number; phase: string }) => void },
        ) => {
          options.onProgress?.({ percent: 40, phase: 'downloading' });
          options.onProgress?.({ percent: 95, phase: 'downloading' });
          options.onProgress?.({ percent: 2, phase: 'extracting' });
          options.onProgress?.({ percent: 60, phase: 'extracting' });
          return { localPath: '/mock/model/path' };
        },
      );

      await requestVoiceModel({ reason: 'prefetch' });

      const monotonic = seen.every((value, i) => i === 0 || value >= (seen[i - 1] ?? 0));
      expect(monotonic).toBe(true);
      expect(getVoiceModelSnapshot().progress).toBe(1);
    });

    it('puts the extract phase above the download phase', async () => {
      sherpa.download.ensureModel.mockImplementation(
        async (
          _category: string,
          _id: string,
          options: { onProgress?: (p: { percent: number; phase: string }) => void },
        ) => {
          options.onProgress?.({ percent: 100, phase: 'downloading' });
          const afterDownload = getVoiceModelSnapshot().progress;
          options.onProgress?.({ percent: 1, phase: 'extracting_resume_skipping' });
          expect(getVoiceModelSnapshot().state).toBe('extracting');
          options.onProgress?.({ percent: 1, phase: 'extracting' });
          expect(getVoiceModelSnapshot().progress).toBeGreaterThanOrEqual(afterDownload);
          return { localPath: '/mock/model/path' };
        },
      );

      await requestVoiceModel({ reason: 'prefetch' });
    });
  });

  describe('snapshot identity', () => {
    it('returns the same reference when nothing has changed', () => {
      // A fresh object per call would spin useSyncExternalStore forever.
      expect(getVoiceModelSnapshot()).toBe(getVoiceModelSnapshot());
    });

    it('returns a new reference after a change', async () => {
      const before = getVoiceModelSnapshot();
      await requestVoiceModel({ reason: 'prefetch' });
      expect(getVoiceModelSnapshot()).not.toBe(before);
    });
  });

  describe('probe and delete', () => {
    it('reports ready from disk without downloading anything', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/mock/model/path');

      const snapshot = await probeVoiceModel();

      expect(snapshot.state).toBe('ready');
      expect(snapshot.localPath).toBe('/mock/model/path');
      expect(sherpa.download.ensureModel).not.toHaveBeenCalled();
    });

    it('recovers when the ready marker disappears between foreground probes', async () => {
      sherpa.download.getModelPath.mockResolvedValueOnce('/mock/model/path');
      await probeVoiceModel();
      expect(await probeVoiceModel()).toMatchObject({
        state: 'absent',
        progress: 0,
        localPath: null,
      });

      await requestVoiceModel({ reason: 'session' });
      expect(sherpa.download.ensureModel).toHaveBeenCalledTimes(1);
    });

    it('a probe started before deletion cannot resurrect the removed model', async () => {
      const pending = Promise.withResolvers<string | null>();
      sherpa.download.getModelPath.mockReturnValueOnce(pending.promise);
      const probe = probeVoiceModel();
      await deleteVoiceModel();
      pending.resolve('/mock/model/path');
      expect(await probe).toMatchObject({ state: 'absent', localPath: null });
    });

    it('leaves the state unknown when the probe itself throws', async () => {
      // A failed probe means "still unknown", not "failed" — only the fetch path
      // may declare a failure, because only it has a reason worth showing.
      sherpa.download.getModelPath.mockRejectedValue(new Error('fs exploded'));

      const snapshot = await probeVoiceModel();

      expect(snapshot.state).toBe('unknown');
    });

    it('drops back to absent after a delete', async () => {
      sherpa.download.getModelPath.mockResolvedValue('/mock/model/path');
      await probeVoiceModel();
      expect(getVoiceModelSnapshot().state).toBe('ready');

      await deleteVoiceModel();

      expect(sherpa.download.deleteModel).toHaveBeenCalledTimes(1);
      expect(getVoiceModelSnapshot()).toMatchObject({ state: 'absent', localPath: null });
    });
  });

  describe('analytics', () => {
    it('distinguishes a metered deferral from a later successful download', async () => {
      net = installNetInfoMock(createNetInfoStateMock(true, { type: 'cellular' }));
      await requestVoiceModel({ reason: 'prefetch' });
      net = installNetInfoMock(createNetInfoStateMock(true));
      await requestVoiceModel({ reason: 'user' });

      expect(getVoiceModelSnapshot().state).toBe('ready');
      expect(analytics.track).toHaveBeenCalledWith(
        ANALYTICS_EVENTS.VOICE_DOWNLOAD_DEFERRED,
        expect.objectContaining({ reason: 'metered' }),
      );
      expect(analytics.track).toHaveBeenCalledWith(
        ANALYTICS_EVENTS.VOICE_DOWNLOAD_FINISHED,
        expect.objectContaining({ outcome: 'completed' }),
      );
    });

    it('a failure is Voice Model Failed with its kind, never the message', async () => {
      sherpa.download.ensureModel.mockRejectedValue(
        new Error('Insufficient disk space. Available: 0.05GB, Required: 0.12GB'),
      );

      await requestVoiceModel({ reason: 'prefetch' });

      expect(analytics.track).toHaveBeenCalledWith(ANALYTICS_EVENTS.VOICE_MODEL_FAILED, {
        modelId: expect.any(String),
        errorKind: 'disk-space',
        trigger: 'prefetch',
      });
    });
  });
});
