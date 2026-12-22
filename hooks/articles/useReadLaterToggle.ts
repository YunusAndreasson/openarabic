import { useRef, useState } from 'react';

import { useToast } from '@/components/providers';
import { STRINGS } from '@/constants/strings';
import { useReadingListMutations } from '@/hooks/articles/useReadingListMutations';
import type { Article } from '@/types/articles.types';
import type { ArticleId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';

/**
 * A Read later button's state and press, for the Read later list and the reader alike.
 *
 * The button and the toast both answer the tap itself. The toast used to wait for
 * the server and the refetch behind it, so "Saved to Read later" arrived two
 * seconds late and could sit beside a bookmark already emptied again.
 *
 * `useState`, not `useOptimistic`: offline the write is queued and does not settle,
 * and React holds every other transition in the app until an async one has.
 */
export function useReadLaterToggle(
  articleId: ArticleId | undefined,
  isInReadingList: boolean,
  article?: Article,
) {
  const { handleToggleReadingList } = useReadingListMutations();
  const { showToast } = useToast();
  // What the last tap asked for, until its write settles. Carries the article, so
  // a list row reused for another text does not inherit it.
  const [asked, setAsked] = useState<{ articleId: ArticleId; saved: boolean } | null>(null);
  const latestTap = useRef(0);

  const saved = asked && asked.articleId === articleId ? asked.saved : isInReadingList;

  const toggle = async () => {
    if (!articleId) return;
    const tap = ++latestTap.current;
    setAsked({ articleId, saved: !saved });
    showToast(
      saved ? STRINGS.REMOVED_FROM_BOOKMARKS : STRINGS.ADDED_TO_BOOKMARKS,
      undefined,
      saved ? ToastType.INFO : ToastType.SUCCESS,
    );
    // Writes share one queue, so a second tap lands after the first. A failure
    // replaces the toast above and hands the button back to the server's answer.
    await handleToggleReadingList(articleId, saved, article);
    if (tap === latestTap.current) setAsked(null);
  };

  return { saved, toggle };
}
