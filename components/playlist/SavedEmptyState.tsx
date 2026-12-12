import { SeededContentEmptyState } from '@/components/common';

import { STRINGS } from '@/constants/strings';
import { useAddBeginnerArticles } from '@/hooks/playlist/useAddBeginnerArticles';

export function SavedEmptyState() {
  const { addArticles, isLoading, hasArticlesAvailable } = useAddBeginnerArticles();

  return (
    <SeededContentEmptyState
      icon="headset-outline"
      title={STRINGS.BOOKMARKS_EMPTY_TITLE}
      seedLabel={STRINGS.PLAYLIST_EMPTY_SEED_CTA}
      onSeed={addArticles}
      isSeeding={isLoading}
      canSeed={hasArticlesAvailable}
    />
  );
}
