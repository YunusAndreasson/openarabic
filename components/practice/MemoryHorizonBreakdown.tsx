import type { JSX } from 'react';
import { StyleSheet } from 'react-native';

import { MetricCardGrid } from '@/components/common/MetricCardGrid';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { HORIZON_BAND_SCOPES } from '@/hooks/vocabulary/useDictionaryList';
import { useMemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';
import { useRecallableMemory } from '@/hooks/vocabulary/useMemoryInsights';
import type { StudyWord } from '@/types/vocabulary.types';
import { getHorizonBand, HORIZON_BAND_RANGES } from '@/utils/memoryHorizon';

import { BandBreakdown, type BreakdownBand } from './BandBreakdown';

/**
 * The memory sheet: the practice hero's own constellation, read out as bands,
 * each one a door into the words it counts.
 *
 * It opens with the count the card used to lead with: how many of the practised
 * words would be remembered if asked now, over how many that is out of. The
 * retention gauge that once stood here was the same fact as a percentage.
 *
 * A snapshot, on purpose. There is no review log — FSRS state lives only on
 * `study_words` as current values — so a "how my horizons grew" series could
 * only be today's state projected backwards. That is exactly what the deleted
 * mastery curve did.
 *
 * Bands run weakest-first because that is the left-to-right order of the
 * constellation above: `HORIZON_BAND_KEYS` and the log-time x-axis are the same
 * sequence, so a row's meter and its column place the same words at the same
 * point. `/review-depth` follows this order rather than the other way round, for
 * exactly that reason — see `DEPTH_BAND_KEYS`.
 */
export function MemoryHorizonBreakdown({ studyWords }: { studyWords: StudyWord[] }): JSX.Element {
  const { bands, notStartedCount, practisedCount, medianDays } =
    useMemoryHorizonDistribution(studyWords);
  const { recallableWords } = useRecallableMemory(studyWords, useFocusedLocalClock());

  // Which band the median falls in — the card's "typical word" given a place on
  // the list rather than repeated as a sentence.
  const typicalBand = getHorizonBand(medianDays);

  // Scaled against the tallest BAND only. `notStartedCount` is deliberately out
  // of it: those words have no horizon, so drawing them on the same scale would
  // put them on an axis they are not on.
  const maxBandCount = bands.reduce((max, band) => Math.max(max, band.count), 0);

  const rows: BreakdownBand[] = bands.map(band => {
    const tag = band.key === typicalBand ? STRINGS.MEMORY_HORIZON_TYPICAL_TAG : undefined;
    return {
      key: band.key,
      label: HORIZON_BAND_RANGES[band.key],
      count: band.count,
      fraction: maxBandCount > 0 ? band.count / maxBandCount : 0,
      tag,
      scope: HORIZON_BAND_SCOPES[band.key],
      clause: tag,
    };
  });

  // Saved but never reviewed. Named in words and kept off the axis, the same
  // way the card's constellation leaves them out: having no horizon is a
  // different statement from "you would forget them immediately".
  if (notStartedCount > 0) {
    rows.push({
      key: 'not-started',
      label: STRINGS.MEMORY_HORIZON_NOT_STARTED,
      count: notStartedCount,
      scope: 'horizon-none',
    });
  }

  return (
    <>
      {practisedCount > 0 && (
        <MetricCardGrid
          metrics={[
            { id: 'recall', label: STRINGS.MEMORY_METRIC_RECALL_NOW, value: recallableWords },
            { id: 'practised', label: STRINGS.MEMORY_METRIC_PRACTISED, value: practisedCount },
          ]}
          style={styles.metricsRow}
        />
      )}
      <BandBreakdown
        bands={rows}
        explainer={
          practisedCount > 0 ? STRINGS.MEMORY_HORIZON_EXPLAINER : STRINGS.MEMORY_HORIZON_EMPTY
        }
      />
    </>
  );
}

MemoryHorizonBreakdown.displayName = 'MemoryHorizonBreakdown';

const styles = StyleSheet.create({
  metricsRow: {
    marginBottom: LAYOUT.SPACING.SMALL,
  },
});
