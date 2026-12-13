import { Box, Column, Row, Text } from '@expo/ui/jetpack-compose';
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
  const well = dark ? colors.darkWell : colors.lightWell;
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
  const pitch = Math.floor((wide ? w - left - 12 : w) / 7);
  const barHeight = wide ? Math.min(46, h - 40) : tight ? 14 : 22;
  const chart = (
    <Row verticalAlignment="bottom">
      {face.week.map((day, i) => (
        <Column
          key={day.date}
          horizontalAlignment="center"
          modifiers={[size(pitch, barHeight + (wide ? 30 : 8))]}
          verticalAlignment="bottom"
        >
          <Box
            modifiers={[
              size(pitch - 4, day.active ? barHeight : 4),
              background(day.active ? accent : i === 6 ? muted : well),
              cornerRadius(5),
            ]}
          />
          {wide ? (
            <Text
              color={i === 6 ? ink : muted}
              style={{ fontSize: 12 / scale, fontWeight: i === 6 ? '700' : '500' }}
            >
              {day.label}
            </Text>
          ) : null}
          <Box modifiers={[size(4, 4)]} />
          <Box modifiers={[size(4, 4), background(i === 6 ? accent : paper), cornerRadius(2)]} />
        </Column>
      ))}
    </Row>
  );
  const hero = Math.min(
    wide ? 52 : tight ? 32 : 42,
    (left - 34) / Math.max(1, String(face.count).length * 0.68),
    (h - (wide ? 0 : barHeight + 8) - 42) / 1.35,
  );
  const copy = (
    <Column modifiers={[size(left, wide ? h : h - barHeight - 8)]} verticalAlignment="center">
      <Text color={muted} maxLines={1} style={{ fontSize: label, fontWeight: '600' }}>
        Study streak
      </Text>
      <Row verticalAlignment="center">
        <Text color={ink} maxLines={1} style={{ fontSize: hero / scale, fontWeight: '700' }}>
          {String(face.count)}
        </Text>
        <Box modifiers={[size(4, 4)]} />
        <Text color={muted} maxLines={1} style={{ fontSize: label, fontWeight: '600' }}>
          {face.unit}
        </Text>
      </Row>
      <Box
        modifiers={
          face.done ? [size(left, tight ? 19 : 23), background(accent), cornerRadius(12)] : []
        }
        contentAlignment="center"
      >
        <Text
          color={face.done ? paper : accent}
          maxLines={1}
          style={{ fontSize: label, fontWeight: '600' }}
        >
          {left < 120 || scale > 1.2 ? face.shortStatus : face.status}
        </Text>
      </Box>
    </Column>
  );
  return wide ? (
    <Row modifiers={surface} verticalAlignment="center">
      {copy}
      <Box modifiers={[size(12, 4)]} />
      {chart}
    </Row>
  ) : (
    <Column modifiers={surface}>
      {copy}
      {chart}
    </Column>
  );
}

export const streakWidget = createWidget<Snapshot>('StudyStreak', layout, streakSeed);
