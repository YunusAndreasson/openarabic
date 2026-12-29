import { BaseCard } from '@/components/common/BaseCard';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { FONTS } from '@/constants/fonts';
import { LAYOUT } from '@/constants/layout';
import { formatCount } from '@/utils/stringUtils';

interface MetricCardProps {
  style?: StyleProp<ViewStyle>;
  value: string | number;
  label: string;
  /** The number is something still running, a streak: it takes the `live` colour. */
  live?: boolean;
}

/**
 * A static readout on a sheet: label on top in subtle ink, value beneath.
 *
 * No surface and no inset, so its text starts on the same edge as the rows below
 * it. A card there was the sheet's own colour in the dark theme, so all it drew
 * was the misalignment. No icon either — in a three-up row on a 375pt iPhone the
 * icon and its gap ate 22pt of a 88pt tile, which is what pushed "Day streak"
 * into an ellipsis.
 */
export const MetricCard = memo<MetricCardProps>(({ value, label, live = false, style }) => {
  const displayValue = typeof value === 'number' ? formatCount(value) : value;

  const valueColor = live ? 'live' : 'text';

  return (
    <BaseCard style={[styles.card, styles.bare, style]}>
      <View style={styles.cardWrapper}>
        <ThemedText
          type="label"
          colorName="subtleLabelText"
          style={styles.label}
          numberOfLines={1}
          // Shrink slightly rather than truncate. Without this the tile silently
          // ellipses a title the moment the text gets wider than its share of
          // the row — a longer label, a translation, or the user turning up
          // Dynamic Type. Capping the scale instead would fix the layout by
          // ignoring an accessibility setting; shrinking the one short caption
          // keeps the title readable and whole.
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {label}
        </ThemedText>

        <View style={styles.valueRow}>
          {/* The same protection the label above already carries: a four-digit
                review count at an accessibility Dynamic Type size is wider than
                its third of a 375pt screen, and RN text does not shrink on its
                own — it wraps, and the tile grows taller than the two beside it. */}
          <ThemedText
            type="heading2"
            colorName={valueColor}
            style={styles.value}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {displayValue}
          </ThemedText>
        </View>
      </View>
    </BaseCard>
  );
});

MetricCard.displayName = 'MetricCard';

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  bare: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    boxShadow: [],
  },
  cardWrapper: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingVertical: LAYOUT.SPACING.SMALL,
    gap: LAYOUT.SPACING.SMALL,
  },
  valueRow: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.TINY,
    justifyContent: 'space-between',
  },
  value: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.XLARGE,
    fontFamily: FONTS.ENGLISH_MEDIUM,
    flexShrink: 1,
  },
  label: {
    alignSelf: 'stretch',
  },
});
