import { useState } from 'react';

import type { ReadingProgress } from '@/services/readingProgress';
import type { ArticleId } from '@/types/branded.types';

type ProgressMap = ReadonlyMap<ArticleId, ReadingProgress>;

/**
 * The reading progress a page of texts is arranged by: what it was when the page
 * was laid out, however much is read after that.
 *
 * Arranged by the progress of the moment, the page changed under the text being
 * read: that text moved to the top, everything under it moved down, and another took
 * its place. Closing it led back to a different page than the one it was opened on.
 *
 * @param isKnown - Whether this is what the server has. Until then the page follows.
 * @param layout - Names the layout. Another name lays the page out again.
 */
export function useHeldProgress(
  progress: ProgressMap,
  isKnown: boolean,
  layout: string | number,
): ProgressMap {
  const [held, setHeld] = useState<{ layout: string | number; progress: ProgressMap } | null>(null);
  if (isKnown && held?.layout !== layout) setHeld({ layout, progress });
  return held?.layout === layout ? held.progress : progress;
}
