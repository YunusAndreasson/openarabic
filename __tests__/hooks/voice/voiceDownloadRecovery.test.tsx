/**
 * What brings a failed voice download back: the hook and the real store, with
 * only the phone (network, storage, SDK) mocked.
 */
import { getFSInfo, hash } from '@dr.pogodin/react-native-fs';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import {
  createNetInfoStateMock,
  installNetInfoMock,
  installSherpaMocks,
} from '@/__tests__/helpers/serviceMocks';
import { useVoiceModelPrefetch } from '@/hooks/voice/useVoiceModelPrefetch';
import { PARAKEET_ARTIFACTS } from '@/constants/voiceModel';
import { __resetVoiceModelStoreForTests, getVoiceModelSnapshot } from '@/services/voiceModelStore';

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn().mockResolvedValue(undefined) },
}));

const WIFI = createNetInfoStateMock(true);
const CELLULAR = createNetInfoStateMock(true, { type: 'cellular' });
const GB = 1_000_000_000;

describe('a failed voice download', () => {
  let ensureModel: jest.Mock;
  let net: ReturnType<typeof installNetInfoMock>;
  let changeAppState: (next: AppStateStatus) => void;

  const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(10)));
  const freeSpace = (bytes: number) =>
    jest.mocked(getFSInfo).mockResolvedValue({
      freeSpace: bytes,
      freeSpaceEx: bytes,
      totalSpace: 64 * GB,
      totalSpaceEx: 64 * GB,
    });
  const comeBack = async () => {
    changeAppState('background');
    changeAppState('active');
    await settle();
  };
  const openApp = async () => {
    const hook = await renderHook(
      ({ active }: { active: boolean }) => useVoiceModelPrefetch({ active }),
      { initialProps: { active: true } },
    );
    await settle();
    return hook;
  };

  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
      changeAppState = handler;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    ensureModel = installSherpaMocks().download.ensureModel;
    // Whatever finishes downloading is intact.
    jest
      .mocked(hash)
      .mockImplementation(
        async path =>
          Object.entries(PARAKEET_ARTIFACTS).find(([file]) => path.endsWith(`/${file}`))?.[1] ?? '',
      );
    net = installNetInfoMock(WIFI);
    freeSpace(20 * GB);
    __resetVoiceModelStoreForTests();
  });

  it('starts by itself once the learner has freed the storage it asked for', async () => {
    freeSpace(0.05 * GB);
    ensureModel.mockRejectedValue(new Error('No space left on device'));
    await openApp();
    expect(getVoiceModelSnapshot()).toMatchObject({ state: 'failed', errorKind: 'disk-space' });

    // Still full: nothing is downloaded only to fail again.
    ensureModel.mockClear();
    await comeBack();
    expect(ensureModel).not.toHaveBeenCalled();
    expect(getVoiceModelSnapshot().errorKind).toBe('disk-space');

    freeSpace(5 * GB);
    ensureModel.mockResolvedValue({ localPath: '/mock/model/path' });
    await comeBack();
    expect(getVoiceModelSnapshot().state).toBe('ready');
  });

  it('does not download into a disk that has no room for it', async () => {
    freeSpace(0.05 * GB);
    await openApp();

    expect(ensureModel).not.toHaveBeenCalled();
    expect(getVoiceModelSnapshot()).toMatchObject({ state: 'failed', errorKind: 'disk-space' });
  });

  it('tries again on return when the server was down and the Wi-Fi never changed', async () => {
    ensureModel.mockRejectedValueOnce(new Error('Network request failed'));
    await openApp();
    expect(getVoiceModelSnapshot()).toMatchObject({ state: 'failed', errorKind: 'network' });

    await comeBack();
    expect(getVoiceModelSnapshot().state).toBe('ready');
  });

  it('does not repeat a download that only turned out bad at the end', async () => {
    ensureModel.mockRejectedValue(new Error('Archive could not be read'));
    await openApp();
    expect(getVoiceModelSnapshot()).toMatchObject({ state: 'failed', errorKind: 'unknown' });

    ensureModel.mockClear();
    await comeBack();
    expect(ensureModel).not.toHaveBeenCalled();
  });

  it('stays off when voice is turned off while it looks', async () => {
    freeSpace(0.05 * GB);
    const { rerender } = await openApp();
    ensureModel.mockClear();

    freeSpace(5 * GB);
    changeAppState('active');
    await rerender({ active: false });
    await settle();
    expect(ensureModel).not.toHaveBeenCalled();
  });

  it('starts on Wi-Fi after the disk filled up during an earlier try', async () => {
    ensureModel.mockRejectedValueOnce(new Error('No space left on device'));
    const { rerender } = await openApp();
    expect(getVoiceModelSnapshot().errorKind).toBe('disk-space');

    net.transitionTo(CELLULAR);
    await rerender({ active: false });
    await rerender({ active: true });
    await settle();
    expect(getVoiceModelSnapshot().state).toBe('waiting-wifi');

    net.transitionTo(WIFI);
    await settle();
    expect(getVoiceModelSnapshot().state).toBe('ready');
  });
});
