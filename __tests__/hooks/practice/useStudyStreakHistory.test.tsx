import { expect, jest, test } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { useStudyStreakHistory } from '@/hooks/practice/useStudyStreakHistory';
import { StudySessionStreakService } from '@/services/studyStreak';
import { readStudyDays } from '@/utils/studyDayLedger';

jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'learner' } }) }));
jest.mock('@/hooks/app/useFocusedLocalClock', () => ({
  useFocusedLocalClock: () => +new Date(2026, 11, 13, 12),
}));
jest.mock('@/utils/studyDayLedger', () => ({ readStudyDays: jest.fn() }));

test('uses saved days while fetching and replaces the chart when the scan finishes', async () => {
  const { wrapper, queryClient } = createHookTestWrapper();
  const live = Promise.withResolvers<Set<string>>();
  const scan = jest
    .spyOn(StudySessionStreakService, 'fetchStudyDayKeys')
    .mockReturnValue(live.promise);
  jest.mocked(readStudyDays).mockResolvedValue(new Set(['2026-12-12']));
  try {
    const { result } = await renderHook(() => useStudyStreakHistory(), { wrapper });
    await waitFor(() => expect(result.current.streakHistory?.metrics.currentStreak).toBe(1));
    expect(result.current.isLoading).toBe(false);
    await act(async () => {
      live.resolve(new Set(['2026-12-12', '2026-12-13']));
    });
    await waitFor(() => expect(result.current.streakHistory?.metrics.currentStreak).toBe(2));
  } finally {
    scan.mockRestore();
    queryClient.clear();
  }
});
