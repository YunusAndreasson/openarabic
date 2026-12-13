import { useQuery } from '@tanstack/react-query';

import { gated, studyStreakQueries } from '@/constants/queries';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useSavedStudyDays } from '@/hooks/practice/useSavedStudyDays';
import { buildStudyHistory } from '@/services/studyStreak';
import type { StreakHistoryData } from '@/services/studyStreak';

interface UseStudyStreakHistoryResult {
  streakHistory: StreakHistoryData | null;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Hook to fetch complete study session streak history with visualization data
 * Used by the study-streak route screen to display 40-day chart and metrics
 *
 * @returns Streak history with daily activity, streak periods, and metrics
 *
 * @example
 * const { streakHistory, isLoading } = useStudyStreakHistory();
 * if (streakHistory) {
 *   <StreakChart dailyActivity={streakHistory.dailyActivity} />
 * }
 */
export function useStudyStreakHistory(): UseStudyStreakHistoryResult {
  const { user } = useAuth();
  const now = useFocusedLocalClock();

  const { data, isLoading, isError } = useQuery(
    gated(id => studyStreakQueries.history(id, 40, now), user?.id),
  );
  const days = useSavedStudyDays(user?.id, data === undefined);
  const streakHistory = data ?? (days ? buildStudyHistory(days, 40, new Date(now)) : null);

  return {
    streakHistory,
    isLoading: !streakHistory && isLoading,
    isError: !streakHistory && isError,
  };
}
