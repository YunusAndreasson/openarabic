import { renderHook } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { rootId } from '@/__tests__/helpers/ids';
import { STRINGS } from '@/constants/strings';
import { useRemoveWord } from '@/hooks/vocabulary/useRemoveWord';
import { commitFeedback } from '@/utils/haptics';
import { showAlert } from '@/utils/showAlert';

const mockHandleRootPress =
  jest.fn<
    (rootId: number, intent: string, options: { onAllowed: () => void }) => Promise<undefined>
  >();
jest.mock('@/hooks/articles/useStudyWordMutations', () => ({
  useStudyWordMutations: () => ({ handleRootPress: mockHandleRootPress }),
}));
jest.mock('@/utils/haptics', () => ({ commitFeedback: jest.fn() }));
jest.mock('@/utils/showAlert', () => ({ showAlert: jest.fn() }));

describe('useRemoveWord', () => {
  beforeEach(() => {
    mockHandleRootPress.mockClear();
  });

  test('removes nothing until the learner confirms', async () => {
    const onRemove = jest.fn();
    const { result } = await renderHook(() => useRemoveWord());

    result.current(rootId(7), onRemove);
    expect(mockHandleRootPress).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();

    const buttons = jest.mocked(showAlert).mock.lastCall?.[2];
    buttons?.find(button => button.text === STRINGS.REMOVE)?.onPress?.();
    expect(mockHandleRootPress).toHaveBeenCalledWith(7, 'remove', expect.anything());
    // Not yet: a removal that never starts must neither buzz nor leave the page.
    expect(commitFeedback).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();

    mockHandleRootPress.mock.lastCall?.[2].onAllowed();
    expect(commitFeedback).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
