/**
 * PracticeStatCards Component
 *
 * The practice home's surface, deliberately shallow, in the order a learner
 * asks about it:
 *
 *   1. what is due now — the number the tab badge shows, directly under the
 *      header's Start action, with the week's shape beside it;
 *   2. what you can recall right now, and how deeply it sits;
 *   3. two habit numbers, sharing one surface.
 *
 * Due leads because the badge points here. Recall led for a while, and the
 * count the learner had just seen on the tab icon was then the smallest number
 * on the screen it opened.
 *
 * Everything else is one tap away, and that is the point. An earlier version of
 * this screen carried the same four blocks PLUS a per-day forecast with its own
 * axis and warning, a vocabulary-growth chart, and three footnote captions under
 * the hero — every number true, and collectively unreadable. The detail did not
 * get deleted, it got put where it can be read properly: the horizon breakdown
 * — the hero's own constellation as bands, each one a door into those words —
 * in /memory-retention; the labelled per-day forecast and the week's slipping
 * counts in /due-words. (The growth series went further: it could only ever
 * rise, and it was later removed from the dictionary header too.)
 */
import { fitsPracticePair } from '@/utils/layoutUtils';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import type { DueWordsForecast } from '@/utils/fsrsUtils';

import { HabitPanel } from './HabitPanel';
import { MemoryHorizonCard } from './MemoryHorizonCard';
import { WeekAheadCard } from './WeekAheadCard';

interface PracticeStatCardsProps {
  dueWords?: number;
  reviewedToday?: number;
  /** Expected words recallable right now. */
  recallableWords?: number;
  /** False when no word has been reviewed yet, so there is no score to show. */
  hasMeasuredMemory?: boolean;
  distribution: MemoryHorizonDistribution;
  forecast?: DueWordsForecast[];
  currentStreak?: number;
  /** False until the streak has actually been read, so a pending or failed
   *  fetch never renders as "0". */
  hasStreak?: boolean;
  /** Σ fsrs_reps — grades given, across the whole collection. */
  totalReviews?: number;
  onDuePress?: () => void;
  onStreakPress?: () => void;
  onMemoryPress?: () => void;
  onReviewsPress?: () => void;
}

export function PracticeStatCards({
  dueWords = 0,
  reviewedToday = 0,
  recallableWords = 0,
  hasMeasuredMemory = true,
  distribution,
  forecast = [],
  currentStreak = 0,
  hasStreak = true,
  totalReviews = 0,
  onDuePress,
  onStreakPress,
  onMemoryPress,
  onReviewsPress,
}: PracticeStatCardsProps) {
  const { width, fontScale } = useWindowDimensions();
  const paired = fitsPracticePair(width, fontScale);

  return (
    <View style={styles.container}>
      <View style={paired ? styles.row : styles.lead}>
        <View style={paired && styles.column}>
          {/* Cost: what is due now, and what each day ahead adds */}
          <WeekAheadCard
            forecast={forecast}
            dueCount={dueWords}
            reviewedToday={reviewedToday}
            onPress={onDuePress}
          />
        </View>
        <View style={paired && styles.column}>
          {/* Capability: what you know right now, and how far it reaches */}
          <MemoryHorizonCard
            recallableWords={recallableWords}
            hasMeasuredMemory={hasMeasuredMemory}
            distribution={distribution}
            onPress={onMemoryPress}
          />
        </View>
      </View>
      {/* Habit */}
      <HabitPanel
        currentStreak={currentStreak}
        hasStreak={hasStreak}
        totalReviews={totalReviews}
        onStreakPress={onStreakPress}
        onReviewsPress={onReviewsPress}
      />
    </View>
  );
}

PracticeStatCards.displayName = 'PracticeStatCards';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: LAYOUT.SPACING.XLARGE },
  // The lead stands off the surfaces below it by more than they stand apart.
  lead: { gap: LAYOUT.SPACING.LARGE },
  column: { flex: 1, minWidth: 0 },
  container: {
    gap: LAYOUT.SPACING.MEDIUM,
  },
});
