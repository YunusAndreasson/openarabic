import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { useChartColors } from '@/constants/chartColors';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import type { DailyReadingActivity } from '@/services/studyStreak';
import { WEEKDAY_LETTERS } from '@/services/widgets/streak';
import { fillTemplate } from '@/utils/fillTemplate';

const DAYS_PER_WEEK = 7;
/** Keeps the dots reading as weeks, not as scattered points, on a wide sheet. */
const MAX_WIDTH = 360;

interface StreakChartProps {
  /** Whole weeks of days, oldest first, ending today. */
  dailyActivity: readonly DailyReadingActivity[];
}

/** `YYYY-MM-DD` parses as UTC midnight, so the weekday is read in UTC too. */
const weekdayLetter = (date: string): string => WEEKDAY_LETTERS[new Date(date).getUTCDay()] ?? '';

/**
 * The last weeks as a calendar: one row a week, one dot a day, ending today.
 *
 * The streak widget's own drawing, carried down several weeks: a day with
 * practice is a dot, a day without is a speck, and today's column is the last
 * one, its letter bold. It used to be a row of forty unlabelled bars, which
 * needed a sentence under it to say what a bar was and what the solid ones
 * meant. An unbroken run of dots needs no telling.
 */
export function StreakChart({ dailyActivity }: StreakChartProps): JSX.Element {
  const colors = useColors();
  const { dataLine } = useChartColors().ui;

  const weeks = Array.from({ length: Math.ceil(dailyActivity.length / DAYS_PER_WEEK) }, (_, week) =>
    dailyActivity.slice(week * DAYS_PER_WEEK, (week + 1) * DAYS_PER_WEEK),
  );
  const practised = dailyActivity.filter(day => day.hasActivity).length;

  return (
    <View
      accessible
      accessibilityLabel={fillTemplate(STRINGS.STREAK_CHART_A11Y, {
        practised,
        days: dailyActivity.length,
      })}
      style={styles.calendar}
      testID="streak-calendar"
    >
      <View style={styles.week}>
        {(weeks.at(-1) ?? []).map((day, index, week) => {
          const isToday = index === week.length - 1;
          return (
            <ThemedText
              key={day.date}
              type="label"
              align="center"
              colorName={isToday ? 'text' : 'subtleLabelText'}
              weight={isToday ? 'medium' : undefined}
              style={styles.day}
            >
              {weekdayLetter(day.date)}
            </ThemedText>
          );
        })}
      </View>
      {weeks.map(week => (
        <View key={week[0]?.date} style={styles.week}>
          {week.map(day => (
            <View key={day.date} style={[styles.day, styles.slot]}>
              <View
                style={
                  day.hasActivity
                    ? [styles.practised, { backgroundColor: dataLine }]
                    : [styles.missed, { backgroundColor: colors.textTertiary }]
                }
              />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const DOT_SIZE = 14;
const SPECK_SIZE = 4;

const styles = StyleSheet.create({
  calendar: {
    alignSelf: 'center',
    gap: LAYOUT.SPACING.SMALL,
    maxWidth: MAX_WIDTH,
    paddingVertical: LAYOUT.SPACING.SMALL,
    width: '100%',
  },
  week: { flexDirection: 'row' },
  day: { flex: 1 },
  slot: { alignItems: 'center', height: DOT_SIZE, justifyContent: 'center' },
  practised: { borderRadius: DOT_SIZE / 2, height: DOT_SIZE, width: DOT_SIZE },
  missed: { borderRadius: SPECK_SIZE / 2, height: SPECK_SIZE, width: SPECK_SIZE },
});
