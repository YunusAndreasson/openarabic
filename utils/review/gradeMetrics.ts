import type { StudyWord } from '@/types/vocabulary.types';
import { wordHoldDays } from '@/utils/fsrsScheduler';
import { hasBeenPractised, isMasteredWord } from '@/utils/wordClassification';

export function gradeMetrics(before: StudyWord, after: StudyWord) {
  return {
    rootId: before.root_id,
    oldStability: hasBeenPractised(before) ? wordHoldDays(before) : undefined,
    newStability: wordHoldDays(after),
    wasMastered: isMasteredWord(before),
    isMastered: isMasteredWord(after),
  };
}
