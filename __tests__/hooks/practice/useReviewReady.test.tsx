import { renderHook, waitFor } from '@testing-library/react-native';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { rootId } from '@/__tests__/helpers/ids';
import { DEFAULT_SESSION_COOLDOWN_HOURS } from '@/constants/fsrs';
import { fsrsQueries } from '@/constants/queries';
import { useReviewReady } from '@/hooks/practice/useReviewReady';
import { audioCache } from '@/services/audioCache';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';
import type { StudyWord } from '@/types/vocabulary.types';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => {
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]);
  },
}));
jest.mock('@/services/studyWordsFSRS');
jest.mock('@/services/audioCache', () => ({ audioCache: { getAudio: jest.fn() } }));

const word = (id: number) =>
  createTestWord({
    root_id: rootId(id),
    root: { id, audio_url: `https://audio.test/${id}.mp3` } as unknown as StudyWord['root'],
  });

beforeEach(() => {
  jest.mocked(audioCache.getAudio).mockImplementation(url => Promise.resolve(url));
});

test('fetches the list the review starts from, and what its first cards say', async () => {
  const due = [1, 2, 3, 4, 5].map(word);
  jest.mocked(studyWordsFSRSService.getFSRSWords).mockResolvedValue(due);
  const { wrapper, queryClient } = createHookTestWrapper();
  const { rerender } = await renderHook(
    ({ owner }: { owner: string | undefined }) => useReviewReady(owner),
    { wrapper, initialProps: { owner: undefined as string | undefined } },
  );
  expect(studyWordsFSRSService.getFSRSWords).not.toHaveBeenCalled();

  await rerender({ owner: 'u1' });
  await waitFor(() => expect(audioCache.getAudio).toHaveBeenCalledTimes(3));
  // The very entry `useFSRS` reads.
  expect(
    queryClient.getQueryData(fsrsQueries.due('u1', DEFAULT_SESSION_COOLDOWN_HOURS).queryKey),
  ).toHaveLength(5);
});

test('leaves a failure to the review itself', async () => {
  jest.mocked(studyWordsFSRSService.getFSRSWords).mockRejectedValue(new Error('offline'));
  const { wrapper } = createHookTestWrapper();
  await renderHook(() => useReviewReady('u1'), { wrapper });
  await waitFor(() => expect(studyWordsFSRSService.getFSRSWords).toHaveBeenCalled());
  expect(audioCache.getAudio).not.toHaveBeenCalled();
});
