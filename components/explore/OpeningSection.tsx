import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { COVER_ASPECT, EXPANDED_WINDOW_WIDTH, LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { Article } from '@/types/articles.types';
import { getArticleRoute } from '@/utils/routeBuilders';

import { ArticleTile } from './ArticleTile';
import { LeadArticle } from './LeadArticle';

/**
 * One photograph across the screen and two under it: on a wide window the two
 * stand beside it, and where large text needs the room they stack.
 */
function useOpeningLayout() {
  const { width, crowded } = useTextLayout();
  const wide = width >= EXPANDED_WINDOW_WIDTH && !crowded;
  return {
    wide,
    section: wide && styles.wideSection,
    lead: wide && styles.wideLead,
    pair: [styles.pair, crowded && styles.stackedPair, wide && styles.widePair],
    tile: crowded || wide ? undefined : styles.tile,
  };
}

/** The top of the page: the day's three photographs. */
export const OpeningSection = ({ articles }: { articles: Article[] }) => {
  const router = useRouter();
  const layout = useOpeningLayout();
  const [lead, ...pair] = articles;
  if (!lead) return null;

  return (
    <View style={layout.section}>
      <View style={layout.lead}>
        <LeadArticle article={lead} inset={layout.wide} testID={`lead-article-${lead.id}`} />
      </View>
      {pair.length > 0 && (
        <View style={layout.pair}>
          {pair.map(article => (
            <View key={article.id} style={layout.tile}>
              <ArticleTile
                article={article}
                onPress={({ id }, coverFrom) =>
                  router.push(
                    getArticleRoute(id, { disableAutoScroll: true, source: 'featured', coverFrom }),
                  )
                }
              />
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
        <View style={[styles.frame, layout.wide && styles.roundFrame, frame]} />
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
    gap: LAYOUT.SPACING.LARGE,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },
  wideLead: { flex: 2 },
  widePair: { flex: 1, flexDirection: 'column', paddingHorizontal: 0, paddingTop: 0 },
  frame: { aspectRatio: COVER_ASPECT, width: '100%' },
  roundFrame: { borderRadius: LAYOUT.BORDER_RADIUS.CONTROL },
  // A one-line title and its byline.
  leadTextSpace: { height: LAYOUT.SPACING.XXXLARGE + LAYOUT.SPACING.LARGE },
});
