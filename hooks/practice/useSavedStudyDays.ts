import { useQuery } from '@tanstack/react-query';
import { readStudyDays } from '@/utils/studyDayLedger';

// Keep the ledger separate so it can never mark the server scan fresh.
// Empty storage also covers read failures and cannot prove a zero streak.
export function useSavedStudyDays(userId: string | undefined, needed: boolean) {
  const { data } = useQuery({
    queryKey: ['saved-study-days', userId] as const,
    enabled: !!userId && needed,
    subscribed: !!userId && needed,
    networkMode: 'always',
    queryFn: readStudyDays,
    gcTime: 0,
    retry: false,
  });
  return userId && needed && data?.size ? data : undefined;
}
