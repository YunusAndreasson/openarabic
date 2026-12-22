import { useMutationState, useQuery } from '@tanstack/react-query';

import { audioQueries, gated } from '@/constants/queries';
import { useReadingList } from '@/hooks/playlist/useReadingList';
import { mergePlaylist } from '@/utils/guestLibrary';
import { readingListRemoveMutation, type ReadingListVariables } from '@/utils/mutationDefaults';
import { useAuth } from '@/hooks/auth/useAuth';
import { useAppSelector } from '@/store/hooks';
import { selectAudioLanguage } from '@/store/settingsSlice';
import { sortByCustomOrder, sortByDateDesc } from '@/utils/sortingUtils';

/** The first entry of each article, leaving out the `removed` ones. */
function uniqueByArticle<T>(
  items: readonly T[],
  articleOf: (item: T) => number | string,
  removed: readonly number[],
): T[] {
  const seen = new Set<number | string>(removed);
  return items.filter(item => {
    const article = articleOf(item);
    if (seen.has(article)) return false;
    seen.add(article);
    return true;
  });
}

/**
 * The reading list and its audio tracks, in the order the Playlist screen
 * shows them: the listener's drag order first, then newest first, one entry
 * per article.
 *
 * Shared by the screen and its header so that Play all plays what the list
 * shows. The header used to read the raw tracks query instead — newest-saved
 * order, ignoring any reordering — so the queue disagreed with the screen it
 * was started from.
 */
export function useSortedEnhancedTracks() {
  const { user } = useAuth();
  const customOrder = useAppSelector(state => state.playlist.customOrder);
  const audioPreference = useAppSelector(selectAudioLanguage);

  const {
    query: readingListQuery,
    data: readingList,
    pending,
    guestOrder,
  } = useReadingList(user?.id);
  // A guest's drag order belongs to the guest; the import already folds it into
  // the account's. Falling back to it pinned old items above newer saves.
  const resolvedOrder = user ? customOrder : guestOrder;

  // A removed text leaves at once, not when the server and the refetch behind it
  // have answered. The mutation is pending until both have, offline included, and
  // a failed one hands the row back.
  const removing = useMutationState({
    filters: { mutationKey: readingListRemoveMutation.mutationKey, status: 'pending' },
    select: mutation => mutation.state.variables as ReadingListVariables | undefined,
  });
  const removedIds = removing.flatMap(variables =>
    variables && variables.userId === user?.id ? [variables.articleId] : [],
  );

  // By custom order, then newest first.
  const sortedAccountList = sortByCustomOrder(
    uniqueByArticle(readingList, item => item.article_id, removedIds),
    resolvedOrder,
    item => item.article_id,
    (a, b) => sortByDateDesc(a.added_at, b.added_at),
  );
  const sortedReadingList =
    user && pending.length && readingList.length
      ? mergePlaylist(pending, guestOrder, sortedAccountList)
      : sortedAccountList;

  const accountTracks = useQuery(
    gated(userId => audioQueries.tracks(userId, audioPreference), user?.id),
  );
  const guestTracks = useQuery(
    audioQueries.playlist(sortedReadingList, audioPreference, !user || pending.length > 0),
  );
  const enhancedTracksQuery = user && pending.length === 0 ? accountTracks : guestTracks;
  const { data: enhancedTracks = [] } = enhancedTracksQuery;

  // One track per article, like the list itself: the tracks are built from the
  // raw reading list, which can hold an article twice.
  const uniqueTracks = uniqueByArticle(
    enhancedTracks,
    track => track.articleId ?? track.id,
    removedIds,
  );
  const sortedEnhancedTracks = sortedReadingList.length
    ? sortByCustomOrder(
        uniqueTracks,
        sortedReadingList.map(item => item.article_id),
        track => track.articleId || 0,
      )
    : uniqueTracks;

  return { readingListQuery, sortedReadingList, enhancedTracksQuery, sortedEnhancedTracks };
}
