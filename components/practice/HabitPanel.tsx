import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedCount, BaseCard } from '@/components/common';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useTextLayout } from '@/hooks/ui/useTextLayout';

import { PracticePanelHeader } from './PracticePanelHeader';

interface HabitPanelProps {
  currentStreak: number;
  /** False until the streak has actually been read. */
  hasStreak: boolean;
  /** Σ fsrs_reps — grades given, across the whole collection. */
  totalReviews: number;
  onStreakPress?: () => void;
  onReviewsPress?: () => void;
}

/**
 * The two habit numbers, side by side on the page. Each half opens its own sheet
 * and answers a press on its own.
 *
 * There was a third, "Revisit", counting words forgotten twice or more. It is
 * gone because the scheduler already brings a forgotten word back sooner, so it
 * read as a second to-do under the one the screen is for. Those words are still
 * browsable through the dictionary's Struggling scope.
 */
export function HabitPanel({
  currentStreak,
  hasStreak,
  totalReviews,
  onStreakPress,
  onReviewsPress,
}: HabitPanelProps): JSX.Element {
  const { crowded: stacked } = useTextLayout();

  return (
    <View style={!stacked && styles.row}>
      <HabitFigure
        label={STRINGS.STREAK_LABEL}
        value={currentStreak}
        // An unread streak is not a streak of zero. Rendering the pending (or
        // failed) state as "0" tells someone on a 43-day run that they have
        // lost it.
        placeholder={hasStreak ? undefined : STRINGS.EMPTY_METRIC}
        accessibilityLabel={
          hasStreak
            ? STRINGS.STREAK_TILE_A11Y.replace('{count}', String(currentStreak))
            : STRINGS.STREAK_TILE_A11Y_EMPTY
        }
        live={hasStreak && currentStreak > 0}
        stacked={stacked}
        onPress={onStreakPress}
      />
      {/* `0` here, not "—": zero reviews is a measured fact for a new learner,
          and the one effort number that cannot be taken away. */}
      <HabitFigure
        label={STRINGS.REVIEWS_LABEL}
        value={totalReviews}
        accessibilityLabel={STRINGS.REVIEWS_TILE_A11Y.replace('{count}', String(totalReviews))}
        stacked={stacked}
        onPress={onReviewsPress}
      />
    </View>
  );
}

HabitPanel.displayName = 'HabitPanel';

interface HabitFigureProps {
  label: string;
  value: number;
  placeholder?: string;
  accessibilityLabel: string;
  /** The number is something still running, a streak: it takes the `live` colour. */
  live?: boolean;
  stacked: boolean;
  onPress?: () => void;
}

function HabitFigure({
  label,
  value,
  placeholder,
  accessibilityLabel,
  live = false,
  stacked,
  onPress,
}: HabitFigureProps) {
  return (
    <BaseCard
      accessibilityLabel={accessibilityLabel}
      contentStyle={styles.figure}
      elevation="none"
      style={[styles.half, !stacked && styles.halfRow]}
      onPress={onPress}
    >
      <PracticePanelHeader label={label} showDisclosure={onPress != null} />
      {/* Hidden from a screen reader while it counts; the half's own label
          says the number. */}
      <AnimatedCount
        value={value}
        placeholder={placeholder}
        type="heading2"
        colorName={live ? 'live' : 'text'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        silent
      />
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  // The outset gives a press some air while the text stays on the page gutter.
  half: { backgroundColor: 'transparent', marginHorizontal: -LAYOUT.SPACING.SMALL },
  halfRow: { flex: 1, minWidth: 0 },
  figure: {
    gap: LAYOUT.SPACING.TINY,
    padding: LAYOUT.SPACING.SMALL,
  },
});
