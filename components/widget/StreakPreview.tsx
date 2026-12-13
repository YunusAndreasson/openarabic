import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { gated, studyStreakQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { widgetDesign } from '@/constants/widgetEdition';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useCurrentTheme } from '@/hooks/theme/useThemeDetection';
import { streakFace } from '@/services/widgets/streak';

export function StreakPreview() {
  const { user } = useAuth();
  const now = useFocusedLocalClock();
  const { data, isLoading } = useQuery(gated(studyStreakQueries.studyDays, user?.id));
  const dark = useCurrentTheme() === 'dark';
  const { colors } = widgetDesign;
  const paper = dark ? colors.darkPaper : colors.lightPaper;
  const accent = dark ? colors.lightAccent : colors.forest;
  const muted = dark ? colors.darkWell : colors.lightWell;
  const face = data && streakFace(data, '', new Date(now));
  return (
    <>
      <View style={[styles.preview, { backgroundColor: paper }]}>
        <ThemedText type="label">{STRINGS.WIDGET_STREAK}</ThemedText>
        {face ? (
          <>
            <View style={styles.summary}>
              <ThemedText type="heading1" style={styles.number}>
                {face.count}
              </ThemedText>
              <ThemedText type="bodyBold">{face.unit}</ThemedText>
            </View>
            <ThemedText
              type="label"
              style={[
                styles.status,
                face.done ? { backgroundColor: accent, color: paper } : { color: accent },
              ]}
            >
              {face.status}
            </ThemedText>
            <View
              style={styles.chart}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {face.week.map((day, i) => (
                <View key={day.date} style={styles.day}>
                  <View
                    style={[
                      styles.bar,
                      { height: day.active ? 24 : 5, backgroundColor: day.active ? accent : muted },
                    ]}
                  />
                  <View style={[styles.dot, { backgroundColor: i === 6 ? accent : paper }]} />
                </View>
              ))}
            </View>
          </>
        ) : (
          <ThemedText>
            {isLoading ? STRINGS.LOADING_STREAK : STRINGS.FAILED_TO_LOAD_STREAK}
          </ThemedText>
        )}
      </View>
      <ThemedText align="center">
        {face?.done ? STRINGS.WIDGET_STREAK_DONE : STRINGS.WIDGET_STREAK_COPY}
      </ThemedText>
    </>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignSelf: 'center',
    minWidth: 176,
    minHeight: 176,
    padding: LAYOUT.SPACING.LARGE,
    borderRadius: LAYOUT.BORDER_RADIUS.LARGE,
    gap: LAYOUT.SPACING.TINY,
    justifyContent: 'space-between',
  },
  summary: { flexDirection: 'row', alignItems: 'baseline', gap: LAYOUT.SPACING.SMALL },
  number: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.MASSIVE,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.MASSIVE * LINE_HEIGHT_MULTIPLIERS.TIGHT,
    fontVariant: ['tabular-nums'],
  },
  status: {
    alignSelf: 'flex-start',
    paddingHorizontal: LAYOUT.SPACING.TINY,
    borderRadius: LAYOUT.BORDER_RADIUS.PILL,
  },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: LAYOUT.SPACING.TINY },
  day: { flex: 1, alignItems: 'center', gap: LAYOUT.SPACING.TINY },
  bar: { width: '100%', borderRadius: LAYOUT.BORDER_RADIUS.PILL },
  dot: { width: 4, height: 4, borderRadius: LAYOUT.BORDER_RADIUS.PILL },
});
