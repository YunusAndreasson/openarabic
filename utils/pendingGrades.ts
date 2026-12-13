import type { QueryClient } from '@tanstack/react-query';

import { FSRS_BASE_KEY } from '@/constants/fsrs';
import type { StudyWord } from '@/types/vocabulary.types';
import type { FSRSGradeVariables } from '@/utils/mutationDefaults';
import { timestampMs } from '@/utils/dateTimeUtils';
import { isDueAt } from '@/utils/wordClassification';

export const GRADE_KEY = [FSRS_BASE_KEY, 'grade'] as const;

// Reapply pending successors in insertion order. A refetch can return a prefix
// of a drill while later attempts are still queued, including after a restart.
export function projectGrades(words: StudyWord[], grades: FSRSGradeVariables[], dueOnly = false) {
  if (!grades.length) return words;
  const byRoot = new Map<number, FSRSGradeVariables[]>();
  for (const grade of grades) {
    const chain = byRoot.get(grade.rootId) ?? [];
    chain.push(grade);
    byRoot.set(grade.rootId, chain);
  }
  const now = Date.now();
  const result: StudyWord[] = [];
  let changed = false;
  for (const original of words) {
    let word = original;
    const chain = byRoot.get(word.root_id);
    if (chain) {
      for (const { expected, update } of chain) {
        if (!expected) continue;
        if (word.created_at !== expected.created || word.fsrs_reps !== expected.reps) continue;
        if (expected.revision !== undefined && word.review_revision !== expected.revision) continue;
        if (
          expected.revision === undefined &&
          expected.last &&
          word.fsrs_last_review &&
          timestampMs(expected.last) !== timestampMs(word.fsrs_last_review)
        )
          continue;
        word = {
          ...word,
          ...update,
          review_revision: undefined,
          pendingAttempt: expected.attempt?.id,
        };
      }
    }
    if (word !== original) {
      changed = true;
      if (dueOnly && !isDueAt(word, now)) continue;
    }
    result.push(word);
  }
  return changed ? result : words;
}

export function withPendingGrades(
  client: QueryClient,
  userId: string,
  words: StudyWord[],
  dueOnly = false,
) {
  const pending = client
    .getMutationCache()
    .findAll({ mutationKey: GRADE_KEY, status: 'pending' })
    .map(m => m.state.variables as FSRSGradeVariables)
    .filter(grade => grade.userId === userId);
  return projectGrades(words, pending, dueOnly);
}
