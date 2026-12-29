import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { largestItemWidth, slotsMoved, SnapRail } from '@/components/common/SnapRail';
import { COVER_ASPECT, EXPANDED_WINDOW_WIDTH, LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useArticleReady } from '@/hooks/articles/useArticlePrefetch';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { ArticleRailItem, Opening } from '@/hooks/explore/useExploreRails';

import { ArticleTile } from './ArticleTile';
import { LeadArticle } from './LeadArticle';

const WIDE_GAP = LAYOUT.SPACING.LARGE;
/** On a wide window the large photograph takes two thirds and the pair the last. */
const WIDE_LEAD_SHARE = 2 / 3;

/**
 * One large photograph, with the edge of the next, and two under it: on a wide
 * window the two stand beside it, and where large text needs the room they stack.
 */
function useOpeningLayout() {
  const { width, crowded } = useTextLayout();
  const wide = width >= EXPANDED_WINDOW_WIDTH && !crowded;
  return {
    wide,
    leadWidth: largestItemWidth(
      wide ? (width - WIDE_GAP - LAYOUT.SCREEN_HORIZONTAL_PADDING) * WIDE_LEAD_SHARE : width,
    ),
    section: [styles.section, wide && styles.wideSection],
    lead: wide && styles.wideLead,
    pair: [styles.pair, crowded && styles.stackedPair, wide && styles.widePair],
    tile: crowded || wide ? undefined : styles.tile,
  };
}

interface LeadProps extends ArticleRailItem {
  index: number;
  itemWidth: number;
  scrollX: SharedValue<number>;
}

/** Beside the photograph in its place only the edge of the next shows, not a letter of its title. */
function Lead({ article, progress, index, itemWidth, scrollX }: LeadProps) {
  const textStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      Math.abs(slotsMoved(scrollX.get(), itemWidth) - index),
      [0.1, 0.7],
      [1, 0],
      'clamp',
    ),
  }));

  return (
    <LeadArticle
      article={article}
      progress={progress}
      isFirst={index === 0}
      textStyle={textStyle}
      testID={`lead-article-${article.id}`}
    />
  );
}

/** Has the text of the photograph in its place ready to open. On its own, so a swipe draws nothing. */
function LeadReady({
  leads,
  itemWidth,
  scrollX,
}: Pick<LeadProps, 'itemWidth' | 'scrollX'> & { leads: ArticleRailItem[] }) {
  const [inPlace, setInPlace] = useState(0);
  useAnimatedReaction(
    () => Math.round(slotsMoved(scrollX.get(), itemWidth)),
    (slot, previous) => {
      if (previous !== null && slot !== previous) scheduleOnRN(setInPlace, slot);
    },
  );
  useArticleReady(leads[inPlace]?.article.id);
  return null;
}

/** The top of the page: the day's photographs. */
export const OpeningSection = ({ leads, pair }: Opening) => {
  const layout = useOpeningLayout();
  const scrollX = useSharedValue(0);
  if (leads.length === 0) return null;

  return (
    <View style={layout.section}>
      <LeadReady leads={leads} itemWidth={layout.leadWidth} scrollX={scrollX} />
      <View style={layout.lead}>
        <SnapRail itemWidth={layout.leadWidth} scrollX={scrollX}>
          {leads.map((item, index) => (
            <Lead
              key={item.article.id}
              {...item}
              index={index}
              itemWidth={layout.leadWidth}
              scrollX={scrollX}
            />
          ))}
        </SnapRail>
      </View>
      {pair.length > 0 && (
        <View style={layout.pair}>
          {pair.map(item => (
            <View key={item.article.id} style={layout.tile}>
              <ArticleTile {...item} source="featured" />
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

/** The same three frames, empty, until the catalogue is here. The covers fade into them. */
export function OpeningPlaceholder() {
  const colors = useColors();
  const layout = useOpeningLayout();
  const frame = { backgroundColor: colors.elevation2 };

  return (
    <View
      accessible
      accessibilityLabel={STRINGS.LOADING_ARTICLES}
      accessibilityRole="progressbar"
      style={layout.section}
    >
      <View style={layout.lead}>
        <View style={[styles.frame, styles.leadFrame, { width: layout.leadWidth }, frame]} />
        <View style={styles.leadTextSpace} />
      </View>
      <View style={layout.pair}>
        {[0, 1].map(place => (
          <View key={place} style={layout.tile}>
            <View style={[styles.frame, styles.roundFrame, frame]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: LAYOUT.SCREEN_TOP_PADDING },
  pair: {
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.XLARGE,
  },
  tile: { flex: 1 },
  stackedPair: { flexDirection: 'column', gap: LAYOUT.SPACING.XLARGE },
  wideSection: {
    flexDirection: 'row',
    gap: WIDE_GAP,
    paddingRight: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  wideLead: { flex: 2 },
  widePair: { flex: 1, flexDirection: 'column', paddingHorizontal: 0, paddingTop: 0 },
  frame: { aspectRatio: COVER_ASPECT, width: '100%' },
  leadFrame: {
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
    marginLeft: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  roundFrame: { borderRadius: LAYOUT.BORDER_RADIUS.CONTROL },
  // A one-line title and its byline.
  leadTextSpace: { height: LAYOUT.SPACING.XXXLARGE + LAYOUT.SPACING.LARGE },
});
