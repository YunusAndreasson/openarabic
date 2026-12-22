import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, type Theme } from '@/constants/colors';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';

const WIDTH = 44;
const HEIGHT = 32;
const LINE_HEIGHT = 3;

/**
 * A theme as it looks: its page, a line of its text and a line of its accent.
 * Given two themes it is split between them, which is what "System" does.
 *
 * Painted from the themes' own palettes, not the current one, so every option
 * shows itself whichever theme the picker is open in.
 */
export function ThemeSwatch({ themes }: { themes: readonly Theme[] }): JSX.Element {
  const { textTertiary } = useColors();

  return (
    <View style={[styles.swatch, { borderColor: textTertiary }]}>
      {themes.map(theme => {
        const { background, text, tint } = Colors[theme];
        return (
          <View key={theme} style={[styles.page, { backgroundColor: background }]}>
            <View style={[styles.line, { backgroundColor: text }]} />
            <View style={[styles.line, styles.accent, { backgroundColor: tint }]} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  swatch: {
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: HEIGHT,
    overflow: 'hidden',
    width: WIDTH,
  },
  page: {
    flex: 1,
    gap: LAYOUT.SPACING.TINY,
    justifyContent: 'center',
    paddingHorizontal: LAYOUT.SPACING.TINY,
  },
  line: {
    borderRadius: LINE_HEIGHT / 2,
    height: LINE_HEIGHT,
  },
  accent: { width: '60%' },
});
