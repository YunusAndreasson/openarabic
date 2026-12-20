import { Capsule, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  accessibilityElement,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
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
        best: 'Best 12 days',
        status: 'Done today',
        shortStatus: 'Done',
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
  const flame = dark ? colors.lightFlame : colors.darkFlame;
  const full = !env.widgetRenderingMode || env.widgetRenderingMode === 'fullColor';
  const tint = (color: string) => (full ? [foregroundStyle(color)] : []);
  const fit = [lineLimit(1), minimumScaleFactor(0.55)];
  const chrome = [
    containerBackground(paper, 'widget'),
    privacySensitive(!!props.generation),
    ...(props.summary ? [accessibilityElement('ignore'), accessibilityLabel(props.summary)] : []),
    widgetURL('open-arabic:///widget/streak?v=' + encodeURIComponent(props.generation)),
  ];
  if (!props.date)
    return (
      <VStack alignment="leading" spacing={6} modifiers={chrome}>
        <Text modifiers={[font({ size: 20, weight: 'bold' }), ...tint(ink)]}>{props.unit}</Text>
        <Text modifiers={[font({ size: 14 }), ...tint(accent)]}>{props.status}</Text>
      </VStack>
    );
  const chart = (
    <HStack spacing={wide ? 8 : 4}>
      {props.week.map((day, i) => {
        const current = !props.timeless && i === 6;
        const diameter = day.active ? (wide ? 15 : 10) : 3;
        const slot = wide ? 15 : 11;
        return (
          <VStack key={day.date} spacing={4}>
            <Capsule
              modifiers={[
                frame({ width: diameter, height: diameter }),
                foregroundStyle(
                  full
                    ? day.active
                      ? accent
                      : muted
                    : { type: 'hierarchical', style: day.active ? 'primary' : 'secondary' },
                ),
                frame({ width: slot, height: slot }),
              ]}
            />
            <Text
              modifiers={[
                font({ size: 10, weight: current ? 'bold' : 'regular' }),
                ...tint(current ? ink : muted),
                ...fit,
              ]}
            >
              {day.label}
            </Text>
          </VStack>
        );
      })}
    </HStack>
  );
  return (
    <HStack spacing={wide ? 8 : 0} modifiers={chrome}>
      <VStack alignment="leading" spacing={2}>
        <HStack spacing={5}>
          <Image
            systemName={props.count ? 'flame.fill' : 'flame'}
            modifiers={[font({ size: 15 }), ...tint(props.count ? flame : muted)]}
          />
          <Text
            modifiers={[
              font({ size: 12, weight: 'medium' }),
              ...tint(props.done ? accent : muted),
              ...fit,
            ]}
          >
            {env.accessibilityText ? props.shortStatus : props.status}
          </Text>
        </HStack>
        <Spacer minLength={0} />
        <Text
          modifiers={[
            font({ size: wide ? 48 : 34, weight: 'semibold' }),
            monospacedDigit(),
            ...tint(ink),
            ...fit,
          ]}
        >
          {String(props.count)}
        </Text>
        <Text modifiers={[font({ size: 15, weight: 'semibold' }), ...tint(ink), ...fit]}>
          Day streak
        </Text>
        {!wide ? chart : null}
      </VStack>
      <Spacer minLength={0} />
      {wide ? (
        <VStack alignment="leading" spacing={12}>
          <Text modifiers={[font({ size: 12, weight: 'medium' }), ...tint(muted), ...fit]}>
            {props.best || 'Last 7 days'}
          </Text>
          {chart}
        </VStack>
      ) : null}
    </HStack>
  );
}
export const streakWidget = createWidget<StudyStreakFace>('StudyStreak', layout, streakSeed);
