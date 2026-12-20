import { Box, Column, Image, Row, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  paddingAll,
  size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { streakSeed, type StudyStreakFace } from './streak';

type Snapshot = StudyStreakFace & { days?: Record<string, StudyStreakFace> };

function layout(
  props: Snapshot | null,
  env: WidgetEnvironment & {
    seed?: StudyStreakFace;
    widthDp?: number;
    heightDp?: number;
    fontScale?: number;
  },
) {
  'widget';
  const face = props ?? env.seed;
  const design = env.seed?.design;
  if (!face || !design) return <Column />;
  const { colors, layout: grid } = design;
  const width = env.widthDp ?? grid.compactWidth;
  const height = env.heightDp ?? grid.defaultHeight;
  const scale = env.fontScale ?? 1;
  const wide = width >= grid.wideWidth;
  const tight = height < 135 || width < 130 || scale >= 1.4;
  const inset = tight ? 8 : wide ? grid.wideInset : grid.inset;
  const w = Math.max(70, Math.floor(width - 2 * inset));
  const h = Math.max(84, Math.floor(height - 2 * inset));
  const dark = env.colorScheme === 'dark';
  const paper = dark ? colors.darkPaper : colors.lightPaper;
  const accent = dark ? colors.lightAccent : colors.forest;
  const ink = dark ? colors.lightInk : colors.darkInk;
  const muted = dark ? colors.lightCaption : colors.darkCaption;
  const flame = dark ? colors.lightFlame : colors.darkFlame;
  const surface = [fillMaxSize(), background(paper), paddingAll(inset)];
  const label = Math.min(14, (tight && h < 115 ? 12 : 16) / scale);
  if (!face.date)
    return (
      <Column modifiers={surface} verticalAlignment="center">
        <Text color={ink} style={{ fontWeight: '700', fontSize: label + 2 }}>
          {face.unit}
        </Text>
        <Text color={accent} style={{ fontSize: label }}>
          {face.status}
        </Text>
      </Column>
    );
  const left = wide ? Math.floor(w * 0.46) : w;
  const pitch = Math.min(wide ? 22 : 17, Math.floor((wide ? w - left - 12 : w) / 7));
  const slot = Math.min(pitch - 2, wide ? 15 : 10);
  const chartHeight = slot + 18;
  const chart = (
    <Row>
      {face.week.map((day, i) => {
        const current = !face.timeless && i === 6;
        const diameter = day.active ? slot : 3;
        return (
          <Column
            key={day.date}
            horizontalAlignment="center"
            modifiers={[size(pitch, chartHeight)]}
          >
            <Box contentAlignment="center" modifiers={[size(pitch, slot)]}>
              <Box
                modifiers={[
                  size(diameter, diameter),
                  background(day.active ? accent : muted),
                  cornerRadius(8),
                ]}
              />
            </Box>
            <Box modifiers={[size(2, 3)]} />
            <Text
              maxLines={1}
              color={current ? ink : muted}
              style={{
                fontSize: Math.min(10, pitch - 2) / scale,
                fontWeight: current ? '700' : '400',
              }}
            >
              {day.label}
            </Text>
          </Column>
        );
      })}
    </Row>
  );
  const copyHeight = wide ? h : h - chartHeight;
  const hero = Math.min(
    wide ? 48 : 34,
    left / Math.max(1, String(face.count).length * 0.68),
    (copyHeight - 36) / 1.4,
  );
  const compact = left < 116 || scale > 1.2;
  const copy = (
    <Column modifiers={[size(left, copyHeight)]} verticalAlignment="center">
      <Row verticalAlignment="center">
        <Image
          source={{ uri: 'study_streak_flame' }}
          tint={face.count ? flame : muted}
          contentDescription={null}
          modifiers={[size(14, 14)]}
        />
        <Box modifiers={[size(4, 4)]} />
        <Text
          color={face.done ? accent : muted}
          maxLines={1}
          style={{ fontSize: (compact ? 11 : 12) / scale, fontWeight: '500' }}
        >
          {compact ? face.shortStatus : face.status}
        </Text>
      </Row>
      <Text color={ink} maxLines={1} style={{ fontSize: hero / scale, fontWeight: '700' }}>
        {String(face.count)}
      </Text>
      <Text
        color={ink}
        maxLines={1}
        style={{ fontSize: (tight ? 12 : 14) / scale, fontWeight: '600' }}
      >
        Day streak
      </Text>
    </Column>
  );
  return wide ? (
    <Row modifiers={surface} verticalAlignment="center">
      {copy}
      <Box modifiers={[size(12, 4)]} />
      <Column>
        <Text color={muted} maxLines={1} style={{ fontSize: 12 / scale, fontWeight: '500' }}>
          {face.best || 'Last 7 days'}
        </Text>
        <Box modifiers={[size(4, 10)]} />
        {chart}
      </Column>
    </Row>
  ) : (
    <Column modifiers={surface}>
      {copy}
      {chart}
    </Column>
  );
}

export const streakWidget = createWidget<Snapshot>('StudyStreak', layout, streakSeed);
