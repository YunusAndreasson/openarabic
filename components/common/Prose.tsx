import type { ReactNode } from 'react';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { useAppSelector } from '@/store/hooks';
import { selectArabicFont } from '@/store/settingsSlice';

const ARABIC = '\\u0600-\\u06FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
/** One or more Arabic words in a row. */
const ARABIC_WORDS = new RegExp(`[${ARABIC}]+(?: [${ARABIC}]+)*`, 'g');
/** A paragraph takes its direction from its first letter; this mark counts as a Latin one. */
const LEFT_TO_RIGHT = '\u200E';

/**
 * An English explanation that names Arabic words.
 *
 * The words are set in the reader's own Arabic face, a step larger, since vowel
 * marks can't be read at the size of the English. And a paragraph that opens with
 * one still runs left to right: it used to flip, and its English came out in
 * scrambled order.
 */
export function Prose({ children }: { children: string }) {
  const fontFamily = useAppSelector(selectArabicFont);
  const runs: ReactNode[] = [LEFT_TO_RIGHT];
  let end = 0;
  for (const { 0: arabic, index } of children.matchAll(ARABIC_WORDS)) {
    runs.push(
      children.slice(end, index),
      <ThemedText key={index} skipDefaultColor style={[TEXT_STYLE, ARABIC_STYLE, { fontFamily }]}>
        {arabic}
      </ThemedText>,
    );
    end = index + arabic.length;
  }
  runs.push(children.slice(end));

  return (
    <ThemedText colorName="secondaryText" style={TEXT_STYLE} type="body">
      {runs}
    </ThemedText>
  );
}

const TEXT_STYLE = {
  lineHeight: LAYOUT.TYPOGRAPHY.SCALE.MEDIUM * LINE_HEIGHT_MULTIPLIERS.RELAXED,
};
const ARABIC_STYLE = { fontSize: LAYOUT.TYPOGRAPHY.SCALE.LARGE };
