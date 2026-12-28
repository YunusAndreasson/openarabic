import { MetricCardGrid } from '@/components/common/MetricCardGrid';
import { memo, useMemo } from 'react';

import { STRINGS } from '@/constants/strings';
import type { StreakHistoryData } from '@/services/studyStreak';

interface StreakMetricsProps {
  metrics: StreakHistoryData['metrics'];
}

export const StreakMetrics = memo<StreakMetricsProps>(({ metrics }) => {
  // Longest and Total are records, so they stay in body ink. The current streak
  // is the one of the three still running, and is lit while it is.
  //
  // Numbers, not strings: MetricCard formats a number (1,000), and a value
  // handed over as `.toString()` skipped that and read "1000".
  const metricData = useMemo(
    () => [
      {
        id: 'current',
        value: metrics.currentStreak,
        label: STRINGS.STUDY_STREAK_CURRENT,
        live: metrics.currentStreak > 0,
      },
      {
        id: 'longest',
        value: metrics.longestStreak,
        label: STRINGS.STUDY_STREAK_LONGEST,
      },
      {
        id: 'total',
        value: metrics.totalReadingDays,
        label: STRINGS.STUDY_STREAK_TOTAL,
      },
    ],
    [metrics.currentStreak, metrics.longestStreak, metrics.totalReadingDays],
  );

  return <MetricCardGrid metrics={metricData} />;
});

StreakMetrics.displayName = 'StreakMetrics';
