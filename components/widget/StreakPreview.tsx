import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui/Icon';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { gated, studyStreakQueries } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { widgetDesign } from '@/constants/widgetEdition';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { useAuth } from '@/hooks/auth/useAuth';
import { useSavedStudyDays } from '@/hooks/practice/useSavedStudyDays';
import { useCurrentTheme } from '@/hooks/theme/useThemeDetection';
import { streakFace } from '@/services/widgets/streak';

export function StreakPreview() {
  const { user } = useAuth();
  const now = useFocusedLocalClock();
  const { data, isLoading } = useQuery(gated(studyStreakQueries.studyDays, user?.id));
  const saved = useSavedStudyDays(user?.id, !data);
  const days = data ?? saved;
  const dark = useCurrentTheme() === 'dark';
  const { colors } = widgetDesign;
  const paper = dark ? colors.darkPaper : colors.lightPaper;
  const accent = dark ? colors.lightAccent : colors.forest;
  const muted = dark ? colors.lightCaption : colors.darkCaption;
  const flame = dark ? colors.lightFlame : colors.darkFlame;
  const face = days && streakFace(days, '', new Date(now));
  return (
    <>
      <View style={[styles.preview, { backgroundColor: paper }]}>
        {face ? (
          <>
            <View style={styles.summary}>
              <Icon
                name={face.count ? 'flame' : 'flame-outline'}
                color={face.count ? flame : muted}
                size={16}
              />
              <ThemedText type="label" style={{ color: face.done ? accent : muted }}>
                {face.status}
              </ThemedText>
            </View>
            <View>
              <ThemedText type="heading1" style={styles.number}>
                {face.count}
              </ThemedText>
              <ThemedText type="bodyBold">{STRINGS.STREAK_LABEL}</ThemedText>
            </View>
            <View style={styles.chart} accessible accessibilityLabel={face.summary}>
              {face.week.map((day, i) => (
                <View key={day.date} style={styles.day}>
                  <View style={styles.slot}>
                    <View
                      style={[
                        styles.dot,
                        day.active ? { backgroundColor: accent } : styles.inactive,
                        !day.active && { backgroundColor: muted },
                      ]}
                    />
                  </View>
                  <ThemedText
                    type="label"
                    style={[styles.weekday, i === 6 ? styles.today : { color: muted }]}
                  >
                    {day.label}
                  </ThemedText>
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
  summary: { flexDirection: 'row', alignItems: 'center', gap: LAYOUT.SPACING.SMALL },
  number: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.MASSIVE,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.MASSIVE * LINE_HEIGHT_MULTIPLIERS.TIGHT,
    fontVariant: ['tabular-nums'],
  },
  chart: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: LAYOUT.SPACING.TINY },
  slot: { height: 12, width: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 11, height: 11, borderRadius: LAYOUT.BORDER_RADIUS.PILL },
  inactive: { width: 3, height: 3 },
  weekday: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.TINY,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.TINY * LINE_HEIGHT_MULTIPLIERS.TIGHT,
    fontWeight: '400',
  },
  today: { fontWeight: '700' },
});
