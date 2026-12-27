import type { JSX } from 'react';

import { SheetExplainer } from '@/components/common';
import { ChartSheetScreen } from '@/components/practice/ChartSheetContent';
import { DueWordsPrognosisChart } from '@/components/practice/charts/DueWordsPrognosisChart';
import { useFocusedLocalClock } from '@/hooks/app/useFocusedLocalClock';
import { dueTimestampMs } from '@/utils/wordClassification';
import { SHORT_SHEET_DETENTS } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useMemoryInsights, type MemoryInsights } from '@/hooks/vocabulary/useMemoryInsights';
import type { StudyWord } from '@/types/vocabulary.types';

/**
 * "4 slipping · 7 more this week", or `null` when nothing is. The chart over it
 * is the all-clear, and for an account that has reviewed nothing both counts are
 * 0 because nothing was measured, which is no all-clear at all.
 *
 * Exported so the rule is testable on its own; the screen only renders it.
 */
export function buildSlippingSummary({
  criticalWords: now,
  criticalWordsInWeek: week,
}: Pick<MemoryInsights, 'criticalWords' | 'criticalWordsInWeek'>): string | null {
  const parts = [];
  if (now > 0) parts.push(STRINGS.PRACTICE_SLIPPING_NOW.replace('{count}', String(now)));
  if (week > 0) {
    const template = now > 0 ? STRINGS.PRACTICE_SLIPPING_WEEK_MORE : STRINGS.PRACTICE_SLIPPING_WEEK;
    parts.push(template.replace('{count}', String(week)));
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * The week's workload, and how much of it is already slipping.
 *
 * The two slipping counts moved here from the memory sheet. They are urgency —
 * words whose recall has fallen past the critical line, and how many more follow
 * within the window if nothing is reviewed — and urgency is what this screen is
 * for. Beside a forecast of what comes due they read as the same sentence; over
 * a memory breakdown they were a second alarm competing with it.
 *
 * Module-level so `ChartSheetContent` gets a stable component reference.
 */
function DueWordsContent({ studyWords }: { studyWords: StudyWord[] }): JSX.Element {
  // Refresh at each due boundary and sample the continuous decay once a minute.
  const nowMs = useFocusedLocalClock(after => {
    let next = after - (after % 60_000) + 60_000;
    for (const word of studyWords) {
      const due = dueTimestampMs(word);
      if (due > after && due < next) next = due;
    }
    return next;
  });
  const insights = useMemoryInsights(studyWords, nowMs);
  const slipping = buildSlippingSummary(insights);

  return (
    <>
      <DueWordsPrognosisChart studyWords={studyWords} nowMs={nowMs} />
      {/* The same closing caption the breakdown sheets use. It used to be
          centred — the only centred body text in the tab — so the one sheet
          whose closing line carries urgency was also the one that did not look
          like the others. */}
      {slipping ? <SheetExplainer text={slipping} /> : null}
    </>
  );
}

export default function DueWordsScreen(): JSX.Element {
  return (
    <ChartSheetScreen
      title={STRINGS.DUE_WORDS_FORECAST}
      ChartComponent={DueWordsContent}
      largeTextDetents={SHORT_SHEET_DETENTS}
    />
  );
}
