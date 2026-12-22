import { BaseCard } from '@/components/common';
import type { JSX } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useAppSelector } from '@/store/hooks';
import { selectArabicFont } from '@/store/settingsSlice';
import {
  getCategoryArabicName,
  getCategoryDisplayName,
  getCategorySubtitle,
} from '@/utils/stringUtils';
import { formatTextCount } from '@/utils/wordCountText';

import { topicColumnCount } from '@/utils/layoutUtils';

const styles = StyleSheet.create({
  // Section owns its screen inset (Explore's scroll container is unpadded so
  // rails can bleed full-width) — keeps the grid flush with section labels.
  filterSectionContainer: {
    gap: LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  // Rows are built explicitly rather than left to `flexWrap`. A percentage
  // `flexBasis` cannot account for the column gap: two 49% cells plus an 8pt gap
  // only fit a row wider than 400pt, so on every phone the second cell wrapped
  // and the "grid" drew as a single column twice as tall as intended.
  gridRow: {
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
  },
  // `minWidth: 0` lets long labels wrap instead of widening their column.
  // An odd final row gets an empty cell, so its card keeps the column width.
  gridItem: {
    flex: 1,
    minWidth: 0,
  },
});

interface FilterItem {
  id: number;
  name: string;
  count?: number; // Add optional count for articles
}

interface FilterSectionProps {
  items: FilterItem[];
  onSelect: (id: number, name?: string, filterType?: string) => void;
  filterType?: string; // Optional filter type to pass to onSelect
}

function CompactNavCard({
  label,
  subtitle,
  arabic,
  count,
  onPress,
}: {
  label: string;
  subtitle?: string;
  /** The topic's own name. It is what sets these apart from any other app's list. */
  arabic?: string;
  count?: number;
  onPress: () => void;
}) {
  const arabicFont = useAppSelector(selectArabicFont);
  // Read in the order that makes sense aloud, with the count given its noun: on
  // its own the number between the two names was just "forty-three".
  const countLabel = count === undefined ? undefined : formatTextCount(count);
  const accessibilityLabel = [label, subtitle, countLabel].filter(Boolean).join(', ');

  return (
    <BaseCard
      accessibilityLabel={accessibilityLabel}
      contentStyle={compactCardStyles.card}
      onPress={onPress}
    >
      {/* The Arabic shares the title's line, not the card's full height. Beside
          both lines it would take its width out of the subtitle too, and in a
          half-width card that cuts "Prophetic Traditions" off mid-word. */}
      <View style={compactCardStyles.titleRow}>
        <ThemedText style={compactCardStyles.label} type="bodyBold">
          {label}
        </ThemedText>
        {arabic && (
          <View
            style={[
              compactCardStyles.arabic,
              arabicFont === 'NotoNastaliqUrdu-Regular' && compactCardStyles.hangingArabic,
            ]}
          >
            <ThemedText numberOfLines={1} type="arabicCompact">
              {arabic}
            </ThemedText>
          </View>
        )}
      </View>
      {/* The ink carries the hierarchy. A local 0.7 opacity on top of it pushed
          the subtitle under AA contrast. */}
      {subtitle && (
        <ThemedText colorName="secondaryText" type="caption">
          {subtitle}
        </ThemedText>
      )}
    </BaseCard>
  );
}

CompactNavCard.displayName = 'CompactNavCard';

const compactCardStyles = StyleSheet.create({
  // BaseCard supplies the radius and the surface; this is only its padding.
  card: {
    paddingVertical: LAYOUT.SPACING.MEDIUM,
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    gap: LAYOUT.SPACING.HALF_TINY,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
  },
  label: {
    flex: 1,
  },
  // The compact Arabic box is taller than the title beside it. Its headroom for
  // the marks runs into the card's padding rather than spreading the two lines.
  arabic: {
    marginVertical: -LAYOUT.SPACING.SMALL,
  },
  // Nastaliq hangs below the line the other faces sit on, into the subtitle.
  hangingArabic: {
    transform: [{ translateY: -LAYOUT.SPACING.TINY }],
  },
});

export function FilterSection({
  items,
  onSelect,
  filterType,
}: FilterSectionProps): JSX.Element | null {
  const { width, fontScale } = useWindowDimensions();
  const columns = topicColumnCount(width, fontScale);
  const handleSelect = (id: number, name?: string) => () => onSelect(id, name, filterType);

  if (!items?.length) {
    return null;
  }

  const rows: FilterItem[][] = [];
  for (let start = 0; start < items.length; start += columns) {
    rows.push(items.slice(start, start + columns));
  }

  return (
    <View style={styles.filterSectionContainer}>
      {rows.map(row => (
        <View key={`filter-row-${row[0]?.id}`} style={styles.gridRow}>
          {row.map(item => (
            <View key={`filter-${item.id}`} style={styles.gridItem}>
              <CompactNavCard
                count={item.count}
                label={getCategoryDisplayName(item.name)}
                subtitle={getCategorySubtitle(item.name)}
                arabic={getCategoryArabicName(item.name)}
                onPress={handleSelect(item.id, item.name)}
              />
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <View key={`space-${index}`} style={styles.gridItem} />
          ))}
        </View>
      ))}
    </View>
  );
}

FilterSection.displayName = 'FilterSection';
