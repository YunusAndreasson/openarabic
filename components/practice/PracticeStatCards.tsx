/**
 * PracticeStatCards Component
 *
 * The practice home's surface, deliberately shallow, in the order a learner
 * asks about it:
 *
 *   1. what is due now — the number the tab badge shows, with the week's shape
 *      beside it and Start directly under both;
 *   2. how long a typical word holds, and how the rest spread around it;
 *   3. two habit numbers, side by side.
 *
 * All of it stands on the page. Hairlines part the three, not surfaces: on a
 * screen this short, a slab round each figure was louder than the figure.
 *
 * Due leads because the badge points here. Memory led for a while, and the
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
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import type { DueWordsForecast } from '@/utils/fsrsUtils';

import { HabitPanel } from './HabitPanel';
import { MemoryHorizonCard } from './MemoryHorizonCard';
import { WeekAheadCard } from './WeekAheadCard';

interface PracticeStatCardsProps {
  /** Start, under the count it works through. */
  action?: ReactNode;
  dueWords?: number;
  reviewedToday?: number;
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
  action,
  dueWords = 0,
  reviewedToday = 0,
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
  const rule = { borderTopColor: useColors().cardBorder };

  return (
    <View style={styles.container}>
      <View style={paired ? styles.row : styles.stack}>
        <View style={[styles.lead, paired && styles.column]}>
          {/* Cost: what is due now, and what each day ahead adds */}
          <WeekAheadCard
            forecast={forecast}
            dueCount={dueWords}
            reviewedToday={reviewedToday}
            onPress={onDuePress}
          />
          {action}
        </View>
        <View style={paired ? styles.column : [styles.section, rule]}>
          {/* Capability: how far what you know reaches */}
          <MemoryHorizonCard distribution={distribution} onPress={onMemoryPress} />
        </View>
      </View>
      {/* Habit */}
      <View style={[styles.section, rule]}>
        <HabitPanel
          currentStreak={currentStreak}
          hasStreak={hasStreak}
          totalReviews={totalReviews}
          onStreakPress={onStreakPress}
          onReviewsPress={onReviewsPress}
        />
      </View>
    </View>
  );
}

PracticeStatCards.displayName = 'PracticeStatCards';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: LAYOUT.SPACING.XLARGE },
  stack: { gap: LAYOUT.SPACING.SECTION },
  lead: { gap: LAYOUT.SPACING.LARGE },
  column: { flex: 1, minWidth: 0 },
  container: { gap: LAYOUT.SPACING.LARGE },
  // The panels carry their own press margin, which is most of the air under it.
  section: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: LAYOUT.SPACING.MEDIUM },
});
