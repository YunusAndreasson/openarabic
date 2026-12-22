import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedCount, BaseCard } from '@/components/common';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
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
 * The two habit numbers, as halves of one surface.
 *
 * They were two tiles, which gave the quietest numbers on the screen as many
 * boxes as the two panels above them together. Each half still opens its own
 * sheet and answers a press on its own.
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
  const colors = useColors();
  const { crowded: stacked } = useTextLayout();

  return (
    <BaseCard contentStyle={stacked ? undefined : styles.row}>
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
      <View
        style={[
          stacked ? styles.ruleAcross : styles.ruleDown,
          { backgroundColor: colors.cardBorder },
        ]}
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
    </BaseCard>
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
      pressFeedback="highlight"
      style={[styles.half, !stacked && styles.halfRow]}
      onPress={onPress}
    >
      <PracticePanelHeader label={label} showDisclosure={onPress != null} />
      {/* Hidden from a screen reader while it counts; the half's own label
          says the number. */}
      <AnimatedCount
        value={value}
        placeholder={placeholder}
        type="sectionTitle"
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
  // The panel around the two owns the rounded surface.
  half: { borderRadius: LAYOUT.BORDER_RADIUS.NONE },
  halfRow: { flex: 1, minWidth: 0 },
  figure: {
    gap: LAYOUT.SPACING.TINY,
    padding: LAYOUT.SPACING.LARGE,
  },
  ruleDown: {
    marginVertical: LAYOUT.SPACING.MEDIUM,
    width: StyleSheet.hairlineWidth,
  },
  ruleAcross: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: LAYOUT.SPACING.LARGE,
  },
});
