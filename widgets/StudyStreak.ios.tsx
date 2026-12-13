import { HStack, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  containerBackground,
  cornerRadius,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  privacySensitive,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { streakSeed, type StudyStreakFace } from './streak';

function layout(
  data: StudyStreakFace | null,
  env: WidgetEnvironment & {
    wordDesign?: StudyStreakFace['design'];
    accessibilityText?: boolean;
  },
) {
  'widget';
  const colors = env.wordDesign?.colors;
  if (!data || !colors) return <VStack>{null}</VStack>;
  // The gallery is the only context that requests illustrative data.
  const props = data.preview
    ? {
        ...data,
        date: 'preview',
        count: 4,
        done: true,
        unit: 'days',
        status: '✓ Done for today',
        shortStatus: '✓ Done',
        week: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => ({
          date: 'preview-' + i,
          label,
          active: i === 0 || i >= 3,
        })),
      }
    : data;
  const wide = env.widgetFamily === 'systemMedium';
  const dark = env.colorScheme === 'dark' || env.isLuminanceReduced;
  const paper = dark ? colors.darkPaper : colors.lightPaper;
  const accent = dark ? colors.lightAccent : colors.forest;
  const ink = dark ? colors.lightInk : colors.darkInk;
  const muted = dark ? colors.lightCaption : colors.darkCaption;
  const well = dark ? colors.darkWell : colors.lightWell;
  const full = !env.widgetRenderingMode || env.widgetRenderingMode === 'fullColor';
  const tint = (color: string) => (full ? [foregroundStyle(color)] : []);
  const fit = [lineLimit(1), minimumScaleFactor(0.55)];
  const chrome = [
    containerBackground(paper, 'widget'),
    privacySensitive(!!props.generation),
    ...(props.summary ? [accessibilityLabel(props.summary)] : []),
    widgetURL('open-arabic:///widget/streak?v=' + encodeURIComponent(props.generation)),
  ];
  if (!props.date)
    return (
      <VStack alignment="leading" spacing={6} modifiers={chrome}>
        <Text modifiers={[font({ size: 20, weight: 'bold' }), ...tint(ink)]}>{props.unit}</Text>
        <Text modifiers={[font({ size: 14 }), ...tint(accent)]}>{props.status}</Text>
      </VStack>
    );
  const summary = (
    <HStack alignment="firstTextBaseline" spacing={5}>
      <Text
        modifiers={[
          font({ size: wide ? 60 : 46, weight: 'bold', design: 'rounded' }),
          ...tint(ink),
          ...fit,
        ]}
      >
        {String(props.count)}
      </Text>
      <Text modifiers={[font({ size: 15, weight: 'semibold' }), ...tint(muted), ...fit]}>
        {props.unit}
      </Text>
    </HStack>
  );
  const status = (
    <Text
      modifiers={[
        font({ size: wide ? 15 : 13, weight: 'semibold' }),
        ...fit,
        ...tint(props.done ? paper : accent),
        ...(props.done && full
          ? [padding({ horizontal: 8, vertical: 4 }), background(accent), cornerRadius(12)]
          : []),
      ]}
    >
      {env.accessibilityText ? props.shortStatus : props.status}
    </Text>
  );
  const chart = (
    <HStack alignment="bottom" spacing={4}>
      {props.week.map((day, i) => (
        <VStack key={day.date} spacing={5} modifiers={[frame({ maxWidth: Infinity })]}>
          <RoundedRectangle
            cornerRadius={5}
            modifiers={[
              frame({ height: day.active ? (wide ? 40 : 20) : 5 }),
              foregroundStyle(day.active ? accent : i === 6 ? muted : well),
              accessibilityLabel(day.label + (day.active ? ', studied' : ', no study')),
            ]}
          />
          {wide ? (
            <Text
              modifiers={[
                font({ size: 12, weight: i === 6 ? 'bold' : 'medium' }),
                ...tint(i === 6 ? ink : muted),
              ]}
            >
              {day.label}
            </Text>
          ) : null}
          <RoundedRectangle
            cornerRadius={2}
            modifiers={[
              frame({ width: 4, height: 4 }),
              foregroundStyle(i === 6 ? accent : 'transparent'),
            ]}
          />
        </VStack>
      ))}
    </HStack>
  );
  const title = (
    <Text modifiers={[font({ size: 13, weight: 'semibold' }), ...tint(muted), ...fit]}>
      Study streak
    </Text>
  );
  return wide ? (
    <HStack spacing={20} modifiers={chrome}>
      <VStack alignment="leading" spacing={3} modifiers={[frame({ maxWidth: Infinity })]}>
        {title}
        {summary}
        {status}
      </VStack>
      <VStack modifiers={[frame({ maxWidth: Infinity })]}>{chart}</VStack>
    </HStack>
  ) : (
    <VStack alignment="leading" spacing={2} modifiers={chrome}>
      {title}
      {summary}
      {status}
      <Spacer minLength={2} />
      {chart}
    </VStack>
  );
}
export const streakWidget = createWidget<StudyStreakFace>('StudyStreak', layout, streakSeed);
