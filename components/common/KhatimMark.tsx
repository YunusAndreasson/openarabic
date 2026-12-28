import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { mixColors } from '@/utils/colorUtils';

/** Tint mixed into the page. Quiet enough to sit behind a glyph, in every theme. */
const FILL_TINT = 0.12;

interface KhatimMarkProps {
  /** Side of the glyph the star holds. */
  glyphSize: number;
  children: ReactNode;
}

/**
 * The plate behind an empty state's glyph: a khatim, the eight-pointed star of
 * two squares laid corner over edge. The Quran's own margin mark (۞) and the
 * tile work of any mosque are drawn from it.
 *
 * It is the app's one ornamental form, so it stays rare. Do not use it for
 * controls, lists or backgrounds. The fill is opaque because the two squares
 * overlap, and an alpha fill would show the seam.
 */
export function KhatimMark({ glyphSize, children }: KhatimMarkProps) {
  const colors = useColors();
  const side = glyphSize + LAYOUT.SPACING.LARGE;
  // Room for the points of the turned square, which layout does not measure.
  const span = Math.ceil(side * Math.SQRT2);
  const square = {
    width: side,
    height: side,
    backgroundColor: mixColors(colors.background, colors.tint, FILL_TINT),
  };

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, { width: span, height: span }]}
    >
      <View style={[styles.square, square]} />
      <View style={[styles.square, styles.turned, square]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: {
    position: 'absolute',
    borderRadius: LAYOUT.SPACING.HALF_TINY,
  },
  turned: {
    transform: [{ rotate: '45deg' }],
  },
});
