import { ResponsiveSheetScreen } from '@/components/common/ResponsiveSheetScreen';
import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheetHeader, BottomSheetStateHandler } from '@/components/common';
import { StreakChart, StreakMetrics } from '@/components/explore';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useStudyStreakHistory } from '@/hooks/practice/useStudyStreakHistory';

export default function StudyStreakScreen(): JSX.Element {
  const {
    streakHistory,
    isLoading: isStreakLoading,
    isError: isStreakError,
  } = useStudyStreakHistory();

  return (
    <ResponsiveSheetScreen testID="study-streak-sheet">
      <BottomSheetStateHandler
        isLoading={isStreakLoading}
        isError={isStreakError}
        isEmpty={!streakHistory}
        loadingMessage={STRINGS.LOADING_STREAK}
        errorMessage={STRINGS.FAILED_TO_LOAD_STREAK}
        emptyMessage={STRINGS.STUDY_STREAK_EMPTY_STATE}
      >
        {/* A definition, the same with or without a live run — what every other
            practice sheet's subtitle is. It used to coach ("Keep the momentum
            going" / "Start your practice habit"). */}
        <BottomSheetHeader title={STRINGS.STREAK_LABEL} subtitle={STRINGS.STUDY_STREAK_SUBTITLE} />

        {streakHistory?.metrics && (
          <View style={styles.streakMetricsContainer}>
            <StreakMetrics metrics={streakHistory.metrics} />
          </View>
        )}

        {streakHistory && <StreakChart dailyActivity={streakHistory.dailyActivity} />}
      </BottomSheetStateHandler>
    </ResponsiveSheetScreen>
  );
}

const styles = StyleSheet.create({
  streakMetricsContainer: {
    marginBottom: LAYOUT.SPACING.SMALL,
  },
});
