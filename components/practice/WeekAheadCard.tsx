import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedCount, BaseCard } from '@/components/common';
import { SkiaDrawing } from '@/components/common/charts/SkiaDrawing';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { formatWeekday } from '@/utils/chartDataUtils';
import { formatDueCount, isDueCountCapped } from '@/utils/dueCountText';
import type { DueWordsForecast } from '@/utils/fsrsUtils';
import { formatWordCount } from '@/utils/wordCountText';

import { WeekAheadBars } from './charts/WeekAheadBars';
import { PracticePanelHeader } from './PracticePanelHeader';

const BARS_WIDTH = LAYOUT.SPACING.XXXLARGE * 3 + LAYOUT.SPACING.XLARGE; // 168
const BARS_HEIGHT = LAYOUT.SPACING.XXXLARGE; // 48
const BARS_GAP = LAYOUT.SPACING.TINY;

interface WeekAheadCardProps {
  /** Seven days of forecast, today first. The bars draw each day's `newlyDue`. */
  forecast: DueWordsForecast[];
  /** The due count the tab badge shows and the Start action works through. */
  dueCount: number;
  /** Unique words whose last review was today. */
  reviewedToday: number;
  onPress?: () => void;
}

/**
 * What is due now, with the shape of the week beside it: what the practice
 * screen leads with.
 *
 * It leads because the tab badge points here. The badge puts a number on the
 * icon, and that number is the first and largest thing on the screen it opens.
 * It stands on the page itself, with no card: everything else on the screen is
 * on a surface, so the one thing that is not is the one that is read first.
 *
 * The detail is still one tap away: each day's count and how many words slip
 * are drawn properly in the /due-words sheet this opens.
 */
export function WeekAheadCard({
  forecast,
  dueCount,
  reviewedToday,
  onPress,
}: WeekAheadCardProps): JSX.Element {
  const { crowded: stacked } = useTextLayout();
  // Per day, not the running total: the first column is everything due now and
  // every later one only what that day adds. `newlyDue[0]` IS the backlog, so
  // the solid column is still the number beside it.
  const counts = forecast.map(day => day.newlyDue);

  // The same spelling the tab badge uses. The bars come from the uncapped
  // forecast over the full word list while this number comes from the clipped
  // due query, so without the "+" the panel could read "100" beside a week whose
  // first bar says otherwise.
  const displayCount = formatDueCount(dueCount);
  const isCapped = isDueCountCapped(dueCount);

  // The most any LATER day adds — off the same series the bars draw, so the
  // sentence describes the drawing. Today's column is the due count already
  // said in the same sentence.
  const peak = counts.slice(1).reduce((max, count) => Math.max(max, count), 0);
  const accessibilityLabel = STRINGS.WEEK_AHEAD_A11Y.replace('{now}', displayCount).replace(
    '{peak}',
    String(peak),
  );

  return (
    <BaseCard
      accessibilityLabel={accessibilityLabel}
      contentStyle={styles.content}
      elevation="none"
      style={styles.panel}
      onPress={onPress}
    >
      <PracticePanelHeader label={STRINGS.DUE_NOW_LABEL} showDisclosure={onPress != null} />

      <View style={[styles.figure, stacked && styles.stackedFigure]}>
        {/* A count past the fetch limit is a floor, not a total: it is set as
            static text because there is no exact value to count up to. */}
        <AnimatedCount
          value={dueCount}
          placeholder={isCapped ? displayCount : undefined}
          type="display"
          style={styles.value}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          silent
        />

        {/* One drawing, read through the panel's own label — never as seven
            loose weekday fragments inside the button. */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.week}
        >
          <SkiaDrawing>
            <WeekAheadBars counts={counts} width={BARS_WIDTH} height={BARS_HEIGHT} gap={BARS_GAP} />
          </SkiaDrawing>
          <View style={styles.days}>
            {forecast.map((day, index) => (
              <ThemedText
                key={day.date.toISOString()}
                type="caption"
                colorName={index === 0 ? 'secondaryText' : 'subtleLabelText'}
                align="center"
                numberOfLines={1}
                maxFontSizeMultiplier={1}
                style={styles.day}
              >
                {formatWeekday(day.date).charAt(0)}
              </ThemedText>
            ))}
          </View>
        </View>
      </View>

      {reviewedToday > 0 && (
        <ThemedText type="caption">
          {STRINGS.TODAY_REVIEWED_TODAY.replace('{words}', formatWordCount(reviewedToday))}
        </ThemedText>
      )}
    </BaseCard>
  );
}

WeekAheadCard.displayName = 'WeekAheadCard';

const styles = StyleSheet.create({
  // On the page, not on a card. The outset gives the press wash some air around
  // the text while the text itself stays on the page gutter.
  panel: {
    backgroundColor: 'transparent',
    marginHorizontal: -LAYOUT.SPACING.SMALL,
  },
  content: {
    padding: LAYOUT.SPACING.SMALL,
    gap: LAYOUT.SPACING.TINY,
  },
  figure: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.LARGE,
    justifyContent: 'space-between',
  },
  stackedFigure: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    gap: LAYOUT.SPACING.SMALL,
  },
  value: {
    flexShrink: 1,
    includeFontPadding: false,
    // Sets the digits on the bars' baseline, so the initials hang below both.
    marginBottom: LAYOUT.SPACING.SMALL,
  },
  week: { width: BARS_WIDTH },
  // Seven equal cells with the bars' own gap, so each initial sits under its bar.
  days: {
    flexDirection: 'row',
    gap: BARS_GAP,
    marginTop: LAYOUT.SPACING.TINY,
  },
  day: {
    flex: 1,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.TINY,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.TINY * LINE_HEIGHT_MULTIPLIERS.TIGHT,
  },
});
