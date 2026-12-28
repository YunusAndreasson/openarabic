import { SeededContentEmptyState } from '@/components/common';
import { ReviewButton } from '@/components/practice/ReviewButton';

import { STRINGS } from '@/constants/strings';
import { useAddCommonWords } from '@/hooks/practice/useAddCommonWords';

export function PracticeEmptyState() {
  const { addWords, isLoading, hasWordsAvailable } = useAddCommonWords();

  return (
    <SeededContentEmptyState
      icon="school-outline"
      title={STRINGS.STUDY_LIST_EMPTY_TITLE}
      seedLabel={STRINGS.PRACTICE_EMPTY_SEED_CTA}
      onSeed={addWords}
      isSeeding={isLoading}
      canSeed={hasWordsAvailable}
    >
      {/* Draws nothing unless a first review was left unfinished. */}
      <ReviewButton />
    </SeededContentEmptyState>
  );
}
