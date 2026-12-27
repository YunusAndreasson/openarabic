import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { rootId } from '@/__tests__/helpers/ids';
import { STRINGS } from '@/constants/strings';
import { useResetWordProgress } from '@/hooks/vocabulary/useResetWordProgress';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';
import { commitFeedback, warningFeedback } from '@/utils/haptics';
import { showAlert } from '@/utils/showAlert';

jest.mock('@/components/providers', () => ({ useToast: () => ({ showToast: jest.fn() }) }));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'learner' } }) }));
jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: { updateWordAndReview: jest.fn() },
}));
jest.mock('@/utils/errorHandling', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/haptics', () => ({ commitFeedback: jest.fn(), warningFeedback: jest.fn() }));
jest.mock('@/utils/showAlert', () => ({ showAlert: jest.fn() }));

const updateWord = jest.mocked(studyWordsFSRSService.updateWordAndReview);

/** Ask to reset a word, and say yes. */
const reset = async () => {
  const { wrapper } = createHookTestWrapper({ withRedux: true });
  const { result } = await renderHook(() => useResetWordProgress(), { wrapper });
  await act(() => result.current.confirmReset(rootId(7)));
  // The question itself is silent.
  expect(commitFeedback).not.toHaveBeenCalled();

  const answer = jest
    .mocked(showAlert)
    .mock.lastCall?.[2]?.find(({ text }) => text === STRINGS.RESET);
  await act(async () => answer?.onPress?.());
};

describe('useResetWordProgress', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('is felt once the word has been reset', async () => {
    updateWord.mockResolvedValue(undefined);
    await reset();

    await waitFor(() => expect(commitFeedback).toHaveBeenCalledTimes(1));
    expect(warningFeedback).not.toHaveBeenCalled();
  });

  test('warns when the reset fails', async () => {
    updateWord.mockRejectedValue(new Error('refused'));
    await reset();

    await waitFor(() => expect(warningFeedback).toHaveBeenCalledTimes(1));
    expect(commitFeedback).not.toHaveBeenCalled();
  });
});
