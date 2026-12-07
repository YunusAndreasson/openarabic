/**
 * The voice-activity gate over react-native-executorch's FSMN detector.
 *
 * The recorder only ever sees the `SpeechGate` contract — `start`, `insert`,
 * `stop`, and a throw when the detector cannot answer — so that contract is
 * what is asserted here, against a stub detector.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  createFsmnVoiceActivityDetector,
  download,
  type FsmnVoiceActivityDetector,
  setTelemetryEnabled,
} from 'react-native-executorch';

import { useSpeechGate } from '@/hooks/voice/useSpeechGate';
import { voiceBreadcrumb } from '@/utils/errorHandling';

jest.mock('react-native-executorch', () => ({
  createFsmnVoiceActivityDetector: jest.fn(),
  download: jest.fn(),
  setTelemetryEnabled: jest.fn(),
  models: { voiceActivityDetection: { FSMN_VAD: { DEFAULT: { modelPath: 'https://model.pte' } } } },
}));
jest.mock('@/utils/errorHandling', () => ({ voiceBreadcrumb: jest.fn() }));
jest.mock('@/utils/reviewDiagnostics', () => ({ mark: jest.fn() }));

const detector = {
  dispose: jest.fn(),
  detectVoice: jest.fn(),
  detectVoiceWorklet: jest.fn(),
  detectVoiceOnStream: jest.fn(),
  resetStream: jest.fn(),
};
const handlers = { onSpeechBegin: jest.fn(), onSpeechEnd: jest.fn() };
const buffer = new Float32Array(1600);

beforeEach(() => {
  jest.mocked(download).mockResolvedValue({ modelPath: '/local/model.pte' });
  jest
    .mocked(createFsmnVoiceActivityDetector)
    .mockResolvedValue(detector as unknown as FsmnVoiceActivityDetector);
});

async function renderLoadedGate() {
  const rendered = await renderHook(() => useSpeechGate({ enabled: true }));
  await waitFor(() => expect(rendered.result.current.isReady).toBe(true));
  return rendered;
}

it('fetches nothing while voice is off', async () => {
  const { result } = await renderHook(() => useSpeechGate({ enabled: false }));

  expect(download).not.toHaveBeenCalled();
  expect(result.current.isReady).toBe(false);
  expect(() => result.current.gate.start(handlers)).toThrow('VAD not loaded');
});

it('downloads the model and builds the detector from the local copy', async () => {
  const { result } = await renderLoadedGate();

  expect(download).toHaveBeenCalledWith(
    { modelPath: 'https://model.pte' },
    { signal: expect.any(AbortSignal) },
  );
  expect(createFsmnVoiceActivityDetector).toHaveBeenCalledWith({ modelPath: '/local/model.pte' });
  expect(result.current.gate.isReady).toBe(true);
});

it("opts out of the library's download analytics before the first download", async () => {
  await renderLoadedGate();

  expect(setTelemetryEnabled).toHaveBeenCalledWith(false);
  expect(jest.mocked(setTelemetryEnabled).mock.invocationCallOrder[0]).toBeLessThan(
    jest.mocked(download).mock.invocationCallOrder[0]!,
  );
});

it('reports speech starting and stopping from the buffers it is fed', async () => {
  const { result } = await renderLoadedGate();
  detector.detectVoiceOnStream
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce('speechStart')
    .mockReturnValueOnce('speechEnd');

  await act(() => result.current.gate.start(handlers));
  // A window always opens on a clean detector, never the last one's audio.
  expect(detector.resetStream).toHaveBeenCalledTimes(1);

  result.current.gate.insert(buffer);
  expect(handlers.onSpeechBegin).not.toHaveBeenCalled();
  result.current.gate.insert(buffer);
  expect(handlers.onSpeechBegin).toHaveBeenCalledTimes(1);
  result.current.gate.insert(buffer);
  expect(handlers.onSpeechEnd).toHaveBeenCalledTimes(1);
  expect(detector.detectVoiceOnStream).toHaveBeenCalledWith(buffer, { detectionMargin: 100 });
});

it('goes quiet once the window is stopped', async () => {
  const { result } = await renderLoadedGate();
  detector.detectVoiceOnStream.mockReturnValue('speechStart');

  await act(() => result.current.gate.start(handlers));
  result.current.gate.stop();
  result.current.gate.insert(buffer);

  expect(handlers.onSpeechBegin).not.toHaveBeenCalled();
  expect(detector.detectVoiceOnStream).not.toHaveBeenCalled();
  expect(detector.resetStream).toHaveBeenCalledTimes(2);
});

it('lets a detector failure through, so the recorder can fall back', async () => {
  const { result } = await renderLoadedGate();
  detector.detectVoiceOnStream.mockImplementation(() => {
    throw new Error('RESOURCE_BUSY');
  });

  await act(() => result.current.gate.start(handlers));
  expect(() => result.current.gate.insert(buffer)).toThrow('RESOURCE_BUSY');
});

it('stays on the energy gate, with a breadcrumb, when the model cannot load', async () => {
  jest.mocked(download).mockRejectedValue(new Error('offline'));
  const { result } = await renderHook(() => useSpeechGate({ enabled: true }));

  await waitFor(() =>
    expect(voiceBreadcrumb).toHaveBeenCalledWith(
      'voice.vad.loadFailed',
      { message: 'offline' },
      'warning',
    ),
  );
  expect(result.current.isReady).toBe(false);
});

it('releases the detector when voice is switched off', async () => {
  const { result, rerender } = await renderHook(
    (props: { enabled: boolean }) => useSpeechGate({ enabled: props.enabled }),
    { initialProps: { enabled: true } },
  );
  await waitFor(() => expect(result.current.isReady).toBe(true));

  await rerender({ enabled: false });

  expect(detector.dispose).toHaveBeenCalledTimes(1);
  expect(result.current.isReady).toBe(false);
  expect(() => result.current.gate.insert(buffer)).toThrow('VAD not loaded');
});

it('disposes a detector that finishes loading after it is no longer wanted', async () => {
  let finish: (value: FsmnVoiceActivityDetector) => void = () => undefined;
  jest.mocked(createFsmnVoiceActivityDetector).mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  const { unmount } = await renderHook(() => useSpeechGate({ enabled: true }));
  await waitFor(() => expect(createFsmnVoiceActivityDetector).toHaveBeenCalled());

  await unmount();
  await act(async () => {
    finish(detector as unknown as FsmnVoiceActivityDetector);
    await Promise.resolve();
  });

  expect(detector.dispose).toHaveBeenCalledTimes(1);
});

it('does not construct a native module when a cached download resolves after unmount', async () => {
  const { promise, resolve } = Promise.withResolvers<{ modelPath: string }>();
  jest.mocked(download).mockReturnValue(promise);
  const { unmount } = await renderHook(() => useSpeechGate({ enabled: true }));
  await unmount();
  await act(async () => {
    resolve({ modelPath: '/local/model.pte' });
  });
  expect(createFsmnVoiceActivityDetector).not.toHaveBeenCalled();
});
