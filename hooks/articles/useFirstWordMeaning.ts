import { use, useEffect, useRef } from 'react';
import { useWindowDimensions, type LayoutRectangle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { ArticleWordTargets } from '@/hooks/articles/articleWordTargets';
import type { SentenceWord } from '@/types/vocabulary.types';
import { TOOLTIP_CONSTANTS } from '@/utils/positioningUtils';

/** The page has arrived and its text is readable before the bubble opens over it. */
const OPEN_DELAY_MS = 800;
/** Two measurements this far apart that agree mean the page has stopped moving. */
const SETTLE_MS = 150;

interface FirstWordMeaningOptions {
  /** The text's first word, or undefined when there is nothing to show. */
  word: SentenceWord | undefined;
  onShow: (word: SentenceWord, layout: LayoutRectangle) => void;
}

/**
 * Shows a new reader that words can be tapped by opening the first one's meaning
 * for them, once per text. A line above it used to say so.
 *
 * @returns a callback for the moments the first word may have come into view: the
 *   list has loaded, or a scroll has ended. On a small phone the title and the
 *   summary fill the first screen, and the bubble waits for its word.
 */
export function useFirstWordMeaning({ word, onShow }: FirstWordMeaningOptions): () => void {
  const targets = use(ArticleWordTargets);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hasShown = useRef(false);

  // Clear of the floating buttons, with the bubble's own height above the word.
  const top =
    insets.top + MIN_TOUCH_TARGET.MEDIUM + LAYOUT.SPACING.SMALL + TOOLTIP_CONSTANTS.HEIGHT;
  const bottom = windowHeight - insets.bottom;

  // Read when a timer fires, so a word tapped in the meantime calls it off.
  const latest = useRef({ word, onShow, top, bottom });
  useEffect(() => {
    latest.current = { word, onShow, top, bottom };
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const look = (delay: number, previousY?: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { word: first } = latest.current;
      if (hasShown.current || !first) return;
      targets?.get(first.id)?.measureInWindow((x, y, width, height) => {
        const now = latest.current;
        const isInView = width > 0 && y >= now.top && y + height <= now.bottom;
        if (hasShown.current || now.word !== first || !isInView) return;
        if (y !== previousY) {
          look(SETTLE_MS, y);
          return;
        }
        hasShown.current = true;
        now.onShow(first, { x, y, width, height });
      });
    }, delay);
  };

  return () => {
    look(OPEN_DELAY_MS);
  };
}
