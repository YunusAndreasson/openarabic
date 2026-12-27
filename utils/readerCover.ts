import { COVER_ASPECT, LAYOUT, MIN_TOUCH_TARGET, READING_COLUMN_WIDTH } from '@/constants/layout';

export interface ReaderCoverLayout {
  width: number;
  height: number;
  /** Where the photograph starts: under the reader's row of buttons. */
  top: number;
  /** Where it ends and the page begins. */
  bottom: number;
}

/**
 * The photograph at the head of a text: whole, as wide as the window up to the
 * reading column, and clear of the buttons. Takes the live window width, because
 * an Android tablet or foldable resizes under a running app.
 */
export function readerCoverLayout(safeAreaTop: number, windowWidth: number): ReaderCoverLayout {
  const width = Math.min(windowWidth, READING_COLUMN_WIDTH);
  const height = Math.round(width / COVER_ASPECT);
  const top = safeAreaTop + MIN_TOUCH_TARGET.MEDIUM + LAYOUT.SPACING.SMALL;
  return { width, height, top, bottom: top + height };
}

/**
 * Where a cover's depth map lives: beside it in the bucket, under the same name.
 * Null for a picture that is not one of ours.
 */
export function coverDepthUrl(coverUrl: string): string | null {
  const match = /^(.*\/images\/)([^/]+)\.[a-z]+$/i.exec(coverUrl);
  return match ? `${match[1]}depth/${match[2]}.webp` : null;
}
