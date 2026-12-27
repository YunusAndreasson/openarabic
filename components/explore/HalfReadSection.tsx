import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BaseCard, ProgressBar, SnapRail } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { EnhancedImage } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { COVER_ASPECT, LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useArticlePrefetch, useArticleReady } from '@/hooks/articles/useArticlePrefetch';
import type { ArticleRailItem } from '@/hooks/explore/useExploreRails';
import { useColors } from '@/hooks/theme/useColors';
import { useCoverFrame } from '@/hooks/explore/useCoverFrame';
import { useOpenText } from '@/hooks/explore/useOpenText';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { exploreRailBasis } from '@/utils/layoutUtils';
import { isHalfRead } from '@/utils/progressUtils';
import { generateStorageUrl } from '@/utils/storageUtils';
import { articleReadingTime } from '@/utils/stringUtils';

/** Wide enough for a title beside its cover, and the next one still shows its edge. */
const ROW_WIDTH_RATIO = 0.78;

/**
 * The texts to pick up again, above everything else. No heading: a cover, a
 * title, a line part-way across and the minutes left already say what it is.
 */
export const HalfReadSection = ({ items }: { items: ArticleRailItem[] }) => {
  const { width } = useTextLayout();
  useArticleReady(items[0]?.article.id);
  if (items.length === 0) return null;

  const basis = exploreRailBasis(width);
  const itemWidth =
    items.length === 1 ? basis - 2 * LAYOUT.SCREEN_HORIZONTAL_PADDING : basis * ROW_WIDTH_RATIO;

  return (
    <View style={styles.section}>
      <SnapRail itemWidth={itemWidth}>
        {items.map(item => (
          <HalfReadRow key={item.article.id} {...item} />
        ))}
      </SnapRail>
    </View>
  );
};

function HalfReadRow({ article, progress }: ArticleRailItem) {
  const openText = useOpenText();
  const colors = useColors();
  const prefetchArticle = useArticlePrefetch();
  const { crowded, wrapArticleText } = useTextLayout();
  const { coverRef, awayStyle, measureCover, getCoverFrame } = useCoverFrame(
    LAYOUT.BORDER_RADIUS.SMALL,
  );
  const timeLeft = articleReadingTime(article, progress);
  const label = `${article.title}, ${timeLeft}`;

  return (
    <BaseCard
      // One that was finished since the page was arranged keeps its place on it.
      accessibilityLabel={isHalfRead(progress) ? `${STRINGS.CONTINUE_READING}, ${label}` : label}
      contentStyle={[styles.row, crowded && styles.stackedRow]}
      elevation="none"
      style={styles.surface}
      onPress={() => openText(article.id, { source: 'continue', coverFrom: getCoverFrame() })}
      onPressIn={() => {
        measureCover();
        prefetchArticle(article.id);
      }}
    >
      <Animated.View ref={coverRef} style={[styles.cover, awayStyle]}>
        <EnhancedImage
          source={generateStorageUrl('images', article.image_url)}
          style={styles.image}
          transition={TIMING_CONSTANTS.TRANSITION_DELAY}
          recyclingKey={`article-${article.id}`}
        />
      </Animated.View>
      <View style={!crowded && styles.text}>
        <ThemedText type="bodyBold" numberOfLines={wrapArticleText ? undefined : 2}>
          {article.title}
        </ThemedText>
        <View style={styles.progress}>
          <ProgressBar
            progress={progress}
            height={LAYOUT.SPACING.HALF_TINY}
            fillColor={colors.readingProgressIndicator}
            backgroundColor={colors.readingProgressBackground}
            style={styles.line}
          />
          <ThemedText type="caption">{timeLeft}</ThemedText>
        </View>
      </View>
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingBottom: LAYOUT.SPACING.MEDIUM,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  // Square, or the corner cuts the end off the progress line.
  surface: { backgroundColor: 'transparent', borderRadius: LAYOUT.BORDER_RADIUS.NONE },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  stackedRow: { alignItems: 'stretch', flexDirection: 'column' },
  text: { flex: 1 },
  cover: {
    aspectRatio: COVER_ASPECT,
    width: LAYOUT.SPACING.XXXLARGE * 2, // 96, so 64 tall
  },
  image: { borderRadius: LAYOUT.BORDER_RADIUS.SMALL, height: '100%', width: '100%' },
  progress: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
  },
  line: { flex: 1, width: 'auto' },
});
