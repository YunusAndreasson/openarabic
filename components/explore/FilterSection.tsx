import { BaseCard } from '@/components/common';
import { ListSeparator } from '@/components/common/ListSeparator';
import { Fragment, type JSX } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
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
  // rails can bleed full-width) — keeps the index flush with section labels.
  columns: {
    flexDirection: 'row',
    gap: LAYOUT.SPACING.XXLARGE,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  // `minWidth: 0` lets long labels wrap instead of widening their column.
  column: {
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

/**
 * One line of the index: the topic, what it means, and its Arabic name at the
 * far edge. The Arabic is what sets this apart from any other app's list, so it
 * is the largest thing on the line.
 */
function TopicRow({
  label,
  subtitle,
  arabic,
  count,
  onPress,
}: {
  label: string;
  subtitle?: string;
  /** The topic's own name. */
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
      contentStyle={rowStyles.row}
      elevation="none"
      pressFeedback="highlight"
      style={rowStyles.surface}
      onPress={onPress}
    >
      {/* Name and meaning share a line and wrap apart when they no longer fit. */}
      <View style={rowStyles.names}>
        <ThemedText type="bodyBold">{label}</ThemedText>
        {subtitle && <ThemedText type="caption">{subtitle}</ThemedText>}
      </View>
      {arabic && (
        <View
          style={[
            rowStyles.arabic,
            arabicFont === 'NotoNastaliqUrdu-Regular' && rowStyles.hangingArabic,
          ]}
        >
          <ThemedText numberOfLines={1} type="arabicCompact" style={rowStyles.arabicName}>
            {arabic}
          </ThemedText>
        </View>
      )}
    </BaseCard>
  );
}

TopicRow.displayName = 'TopicRow';

const rowStyles = StyleSheet.create({
  // The outset gives a press some air while the text stays on the page gutter.
  surface: {
    backgroundColor: 'transparent',
    marginHorizontal: -LAYOUT.SPACING.SMALL,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
    minHeight: LAYOUT.SPACING.XXXLARGE + LAYOUT.SPACING.SMALL,
    paddingHorizontal: LAYOUT.SPACING.SMALL,
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
  names: {
    alignItems: 'baseline',
    columnGap: LAYOUT.SPACING.SMALL,
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  // The Arabic box is taller than the name beside it. Its headroom for the marks
  // runs into the row's padding rather than making the row taller.
  arabic: { marginVertical: -LAYOUT.SPACING.MEDIUM },
  arabicName: { fontSize: LAYOUT.TYPOGRAPHY.SCALE.XXLARGE },
  // Nastaliq hangs below the line the other faces sit on.
  hangingArabic: { transform: [{ translateY: -LAYOUT.SPACING.TINY }] },
});

export function FilterSection({
  items,
  onSelect,
  filterType,
}: FilterSectionProps): JSX.Element | null {
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();
  const columns = topicColumnCount(width, fontScale);
  const handleSelect = (id: number, name?: string) => () => onSelect(id, name, filterType);

  if (!items?.length) {
    return null;
  }

  // Read down one column and then the next, as an index is.
  const perColumn = Math.ceil(items.length / columns);

  return (
    <View style={styles.columns}>
      {Array.from({ length: columns }, (_, column) => (
        <View key={`topics-${column}`} style={styles.column}>
          {items.slice(column * perColumn, (column + 1) * perColumn).map((item, index) => (
            <Fragment key={`filter-${item.id}`}>
              {index > 0 && (
                <ListSeparator color={colors.cardBorder} height={ListSeparator.RULE_HEIGHT} />
              )}
              <TopicRow
                count={item.count}
                label={getCategoryDisplayName(item.name)}
                subtitle={getCategorySubtitle(item.name)}
                arabic={getCategoryArabicName(item.name)}
                onPress={handleSelect(item.id, item.name)}
              />
            </Fragment>
          ))}
        </View>
      ))}
    </View>
  );
}

FilterSection.displayName = 'FilterSection';
