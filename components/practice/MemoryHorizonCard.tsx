import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/common';
import { SkiaDrawing } from '@/components/common/charts/SkiaDrawing';
import { ThemedText } from '@/components/primitives/ThemedText';
import { useChartColors } from '@/constants/chartColors';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import { fillTemplate } from '@/utils/fillTemplate';
import { DOT_RADIUS, DOT_TEXTURE_SIZE } from '@/utils/horizonBandPath';
import { getHorizonBandsAccessibilityLabel } from '@/utils/memoryHorizon';

import { MemoryHorizonBand } from './charts/MemoryHorizonBand';
import { PracticePanelHeader } from './PracticePanelHeader';

interface MemoryHorizonCardProps {
  distribution: MemoryHorizonDistribution;
  onPress?: () => void;
}

/**
 * How long a typical word holds, over the drawing that says so: every practised
 * word as a dot along time, with the typical one's rule standing at the same
 * figure the card leads with.
 *
 * Second on the practice screen, under the due count. It led with "Words you'd
 * recall right now" for a while, a number the drawing under it did not show and
 * a Help entry had to explain; that count now opens the sheet one tap down. The
 * card before that led with "Words in practice", an inventory that could only
 * rise and rewarded adding words.
 */
export function MemoryHorizonCard({ distribution, onPress }: MemoryHorizonCardProps): JSX.Element {
  const { crowded: stackHeadline } = useTextLayout();
  const { dataLine } = useChartColors().ui;
  const { bands, medianLabel, medianFraction, hasDistribution } = distribution;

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

  const accessibilityLabel = hasDistribution
    ? fillTemplate(STRINGS.HORIZON_BAND_A11Y, {
        horizon: medianLabel,
        breakdown: getHorizonBandsAccessibilityLabel(bands),
      }) + dotScaleNote
    : STRINGS.HORIZON_BAND_A11Y_EMPTY;

  return (
    <BaseCard
      accessibilityLabel={accessibilityLabel}
      elevation="none"
      style={styles.panel}
      onPress={onPress}
    >
      <View style={styles.header}>
        <PracticePanelHeader
          label={STRINGS.PRACTICE_TYPICAL_WORD_LABEL}
          showDisclosure={onPress != null}
        />

        <View style={[styles.headline, stackHeadline && styles.stackedHeadline]}>
          {/* Nothing practised is not a measurement of zero, so it is a dash. */}
          <ThemedText type="heading2" style={styles.value}>
            {hasDistribution ? medianLabel : STRINGS.EMPTY_METRIC}
          </ThemedText>
          {!hasDistribution && (
            <ThemedText type="caption" style={styles.empty}>
              {STRINGS.MEMORY_HORIZON_EMPTY}
            </ThemedText>
          )}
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
  // On the page, like the due count over it.
  panel: { backgroundColor: 'transparent' },
  header: {
    gap: LAYOUT.SPACING.TINY,
    paddingTop: LAYOUT.SPACING.SMALL,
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
  empty: {
    flexShrink: 1,
  },
  stackedHeadline: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    gap: LAYOUT.SPACING.TINY,
  },
  // The canvas is exactly the panel's own width, so it takes no padding.
  band: {
    marginTop: LAYOUT.SPACING.SMALL,
    paddingBottom: LAYOUT.SPACING.SMALL,
  },
});
