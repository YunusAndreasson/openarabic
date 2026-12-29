import { useQuery } from '@tanstack/react-query';

import { gated, studyStreakQueries } from '@/constants/queries';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useSavedStudyDays } from '@/hooks/practice/useSavedStudyDays';
import { calculateStreakFromDayKeys } from '@/services/studyStreak';
import type { StudyStreak } from '@/services/studyStreak';

interface UseStudyStreakResult {
  streak: StudyStreak | null;
}

/**
 * Hook to fetch and manage study session streak data
 * Tracks daily study session completion for motivating consistent practice
 *
 * @returns Study streak data
 *
 * @example
 * const { streak } = useStudyStreak();
 * const currentStreak = streak?.currentStreak ?? 0;
 */
export function useStudyStreak(): UseStudyStreakResult {
  const { user } = useAuth();
  const now = useFocusedLocalClock();

  const { data } = useQuery(gated(id => studyStreakQueries.streak(id, now), user?.id));
  const days = useSavedStudyDays(user?.id, data === undefined);
  const streak = data ?? (days ? calculateStreakFromDayKeys(days, new Date(now)) : null);

  return { streak };
}
