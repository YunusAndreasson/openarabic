import { useQuery } from '@tanstack/react-query';

import { gated, studyStreakQueries } from '@/constants/queries';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useSavedStudyDays } from '@/hooks/practice/useSavedStudyDays';
import { buildStudyHistory } from '@/services/studyStreak';
import type { StreakHistoryData } from '@/services/studyStreak';

/** Six whole weeks: the calendar draws one row a week. */
const CHART_DAYS = 42;

interface UseStudyStreakHistoryResult {
  streakHistory: StreakHistoryData | null;
  isLoading: boolean;
  isError: boolean;
}

/**
 * Hook to fetch complete study session streak history with visualization data
 * Used by the study-streak route screen to display the calendar and metrics
 *
 * @returns Streak history with daily activity and metrics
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
    gated(id => studyStreakQueries.history(id, CHART_DAYS, now), user?.id),
  );
  const days = useSavedStudyDays(user?.id, data === undefined);
  const streakHistory = data ?? (days ? buildStudyHistory(days, CHART_DAYS, new Date(now)) : null);

  return {
    streakHistory,
    isLoading: !streakHistory && isLoading,
    isError: !streakHistory && isError,
  };
}
