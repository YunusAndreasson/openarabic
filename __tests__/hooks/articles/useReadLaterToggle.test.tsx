import { act, renderHook } from '@testing-library/react-native';

import { STRINGS } from '@/constants/strings';
import { useReadLaterToggle } from '@/hooks/articles/useReadLaterToggle';
import { ToastType } from '@/types/enums';

import { articleId } from '../../helpers/ids';

const mockToggle = jest.fn<Promise<boolean>, unknown[]>();
const mockShowToast = jest.fn();

jest.mock('@/components/providers', () => ({ useToast: () => ({ showToast: mockShowToast }) }));
jest.mock('@/hooks/articles/useReadingListMutations', () => ({
  useReadingListMutations: () => ({ handleToggleReadingList: mockToggle }),
}));

const ID = articleId(1);

describe('useReadLaterToggle', () => {
  test('answers the tap before the write has settled', async () => {
    mockToggle.mockReturnValue(new Promise(() => {}));
    const { result } = await renderHook(() => useReadLaterToggle(ID, false));

    await act(async () => void result.current.toggle());

    expect(result.current.saved).toBe(true);
    expect(mockToggle).toHaveBeenCalledWith(ID, false, undefined);
    expect(mockShowToast).toHaveBeenCalledWith(
      STRINGS.ADDED_TO_BOOKMARKS,
      undefined,
      ToastType.SUCCESS,
    );
  });

  // Offline a write never settles; the button must still take the next tap.
  test('lets the latest tap win while an earlier write is still queued', async () => {
    let finishFirst: (ok: boolean) => void = () => {};
    mockToggle
      .mockReturnValueOnce(new Promise(resolve => (finishFirst = resolve)))
      .mockReturnValue(new Promise(() => {}));
    const { result, rerender } = await renderHook(
      ({ inList }: { inList: boolean }) => useReadLaterToggle(ID, inList),
      { initialProps: { inList: false } },
    );

    await act(async () => void result.current.toggle());
    await act(async () => void result.current.toggle());
    expect(result.current.saved).toBe(false);
    expect(mockToggle).toHaveBeenLastCalledWith(ID, true, undefined);
    expect(mockShowToast).toHaveBeenLastCalledWith(
      STRINGS.REMOVED_FROM_BOOKMARKS,
      undefined,
      ToastType.INFO,
    );

    // The save lands first; the button keeps showing what was asked for last.
    await rerender({ inList: true });
    await act(async () => finishFirst(true));
    expect(result.current.saved).toBe(false);
  });

  test('returns to the server’s answer when the write fails', async () => {
    mockToggle.mockResolvedValue(false);
    const { result } = await renderHook(() => useReadLaterToggle(ID, false));

    await act(async () => result.current.toggle());

    expect(result.current.saved).toBe(false);
  });

  test('does nothing without an article', async () => {
    const { result } = await renderHook(() => useReadLaterToggle(undefined, false));

    await act(async () => result.current.toggle());

    expect(mockToggle).not.toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });
});
