import { renderHook } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { rootId } from '@/__tests__/helpers/ids';
import { STRINGS } from '@/constants/strings';
import { useRemoveWord } from '@/hooks/vocabulary/useRemoveWord';
import { showAlert } from '@/utils/showAlert';

const mockHandleRootPress = jest.fn();
jest.mock('@/hooks/articles/useStudyWordMutations', () => ({
  useStudyWordMutations: () => ({ handleRootPress: mockHandleRootPress }),
}));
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
    expect(mockHandleRootPress).toHaveBeenCalledWith(7, 'remove');
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
