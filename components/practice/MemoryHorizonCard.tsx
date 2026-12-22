import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedCount, BaseCard } from '@/components/common';
import { SkiaDrawing } from '@/components/common/charts/SkiaDrawing';
import { ThemedText } from '@/components/primitives/ThemedText';
import { useChartColors } from '@/constants/chartColors';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import { DOT_RADIUS, DOT_TEXTURE_SIZE } from '@/utils/horizonBandPath';
import { getHorizonBandsAccessibilityLabel } from '@/utils/memoryHorizon';
import { formatCount } from '@/utils/stringUtils';

import { MemoryHorizonBand } from './charts/MemoryHorizonBand';
import { PracticePanelHeader } from './PracticePanelHeader';

interface MemoryHorizonCardProps {
  /** Expected words recallable right now — Σ of every measured word's recall. */
  recallableWords: number;
  /** False until something has actually been reviewed. */
  hasMeasuredMemory: boolean;
  distribution: MemoryHorizonDistribution;
  onPress?: () => void;
}

/**
 * What the learner can recall right now, and how deeply it sits.
 *
 * Second on the practice screen, under the due count. It led the screen until
 * the tab badge made the case against that: the badge promises a number, and
 * the first card a learner met answered a different question.
 *
 * This replaced a card that led with "Words in practice" — an inventory number
 * over a line built from `created_at` that contained no FSRS data at all, could
 * only ever rise, and rewarded ADDING words, which argues with the app's own
 * intake pacing. What is here instead is exact, forward-looking, and moves when
 * the learner reviews.
 */
export function MemoryHorizonCard({
  recallableWords,
  hasMeasuredMemory,
  distribution,
  onPress,
}: MemoryHorizonCardProps): JSX.Element {
  const { crowded: stackHeadline } = useTextLayout();
  const { dataLine } = useChartColors().ui;
  const { bands, medianLabel, medianFraction, practisedCount, hasDistribution } = distribution;

  // The dot scale, whenever a dot stops meaning one word. A unit chart whose dot
  // has quietly started standing for four words tells "count the dots" as a
  // false instruction, and above about fifteen words in one column — an ordinary
  // collection — that is every learner's chart. So it is keyed beside the
  // drawing, and said in the spoken label.
  const { wordsPerDot } = distribution;
  const dotScaleNote =
    wordsPerDot > 1
      ? ` ${STRINGS.PRACTICE_DOT_SCALE.replace('{count}', String(wordsPerDot))}.`
      : '';

  const accessibilityLabel = hasMeasuredMemory
    ? STRINGS.HORIZON_BAND_A11Y.replace('{recall}', String(recallableWords))
        .replace('{total}', String(practisedCount))
        .replace('{breakdown}', getHorizonBandsAccessibilityLabel(bands)) + dotScaleNote
    : STRINGS.HORIZON_BAND_A11Y_EMPTY;

  return (
    <BaseCard onPress={onPress} accessibilityLabel={accessibilityLabel}>
      <View style={styles.header}>
        <PracticePanelHeader
          label={STRINGS.PRACTICE_RECALL_NOW_LABEL}
          showDisclosure={onPress != null}
        />

        <View style={[styles.headline, stackHeadline && styles.stackedHeadline]}>
          <AnimatedCount
            value={recallableWords}
            // Nothing practised is not a measurement of zero. "0" here would
            // tell someone who has just built a word list that they would
            // remember none of it.
            placeholder={hasMeasuredMemory ? undefined : STRINGS.EMPTY_METRIC}
            type="heading2"
            style={styles.value}
            // The card announces the whole story in one sentence; a second
            // reading of the bare number would only repeat part of it.
            silent
          />
          <ThemedText type="caption" style={styles.denominator}>
            {hasMeasuredMemory
              ? STRINGS.PRACTICE_RECALL_OF_TOTAL.replace('{total}', formatCount(practisedCount))
              : STRINGS.PRACTICE_RECALL_EMPTY}
          </ThemedText>
          {hasDistribution && wordsPerDot > 1 && (
            <View style={[styles.key, stackHeadline && styles.stackedKey]}>
              <View style={[styles.keyDot, { backgroundColor: dataLine }]} />
              <ThemedText type="caption" colorName="subtleLabelText">
                {STRINGS.PRACTICE_DOT_KEY.replace('{count}', String(wordsPerDot))}
              </ThemedText>
            </View>
          )}
        </View>
      </View>

      {/* Canvas + its axis labels are one drawing, so they are hidden from the
          accessibility tree wholesale. Without this, VoiceOver reads the four
          axis captions as orphan fragments — "Days", "Weeks", "Months",
          "A year+" — inside the button. */}
      <SkiaDrawing>
        <View
          style={styles.band}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <MemoryHorizonBand
            bins={distribution.bins}
            wordsPerDot={distribution.wordsPerDot}
            medianFraction={medianFraction}
            medianLabel={medianLabel}
            hasDistribution={hasDistribution}
            horizonByRootId={distribution.horizonByRootId}
          />
        </View>
      </SkiaDrawing>
    </BaseCard>
  );
}

MemoryHorizonCard.displayName = 'MemoryHorizonCard';

const styles = StyleSheet.create({
  header: {
    gap: LAYOUT.SPACING.TINY,
    paddingTop: LAYOUT.SPACING.LARGE,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
  },
  key: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.TINY,
    marginStart: 'auto',
  },
  stackedKey: { marginStart: 0 },
  keyDot: {
    borderRadius: DOT_RADIUS,
    height: DOT_TEXTURE_SIZE,
    width: DOT_TEXTURE_SIZE,
  },
  headline: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
  },
  value: {
    includeFontPadding: false,
  },
  denominator: {
    flexShrink: 1,
  },
  stackedHeadline: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    gap: LAYOUT.SPACING.TINY,
  },
  // Full-bleed: the canvas is exactly the card's own width, so it must not sit
  // inside horizontal padding or it overflows the rounded corners.
  band: {
    marginTop: LAYOUT.SPACING.SMALL,
    paddingBottom: LAYOUT.SPACING.MEDIUM,
  },
});
