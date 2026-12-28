import { StyleSheet } from 'react-native';

import { getElevation } from '@/constants/elevation';
import { LAYOUT } from '@/constants/layout';
import type { ThemeColors } from '@/types/ui/theme.types';

// The receipt and reminder appear together after the first review.
export function getReviewPanelStyles(colors: ThemeColors, gap: number) {
  return {
    panel: [
      styles.panel,
      { gap, backgroundColor: colors.card, borderColor: colors.border },
      getElevation(colors, 'CARD'),
    ],
    title: styles.title,
    schedule: [styles.schedule, { borderColor: colors.border }],
  };
}

const styles = StyleSheet.create({
  panel: {
    padding: LAYOUT.CARD.PADDING.COMFORTABLE,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    borderRadius: LAYOUT.BORDER_RADIUS.LARGE,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
    flexWrap: 'wrap',
  },
  schedule: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: LAYOUT.SPACING.SMALL,
    borderTopWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
});
