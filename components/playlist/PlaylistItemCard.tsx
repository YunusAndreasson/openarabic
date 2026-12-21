import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { BaseCard, ProgressBar } from '@/components/common';
import { memo, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EnhancedImage, GlyphButton } from '@/components/ui';
import { ThemedText } from '@/components/primitives/ThemedText';

import { DragHandle, type DragHandleProps } from './DragHandle';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { STRINGS } from '@/constants/strings';
import { FONTS } from '@/constants/fonts';
import { LAYOUT, MIN_TOUCH_TARGET, TEXT_STYLES } from '@/constants/layout';
import { useDragLift } from '@/hooks/cards';
import { useColors } from '@/hooks/theme/useColors';
import type { PressableLikeProps } from '@/types/ui/base.types';
import { fillTemplate } from '@/utils/fillTemplate';

interface PlaylistItemCardProps {
  title: string;
  secondaryText: string;
  onPress?: () => void;
  onPressIn?: () => void;
  editMode?: boolean;
  onDelete?: () => void;
  dragHandleProps?: DragHandleProps;
  isBeingDragged?: boolean;
  // Image for bookmarks-style display
  imageUrl?: string;
  // Unique article ID for recycling key
  articleId?: number;
  // Reading progress - always shown (0% = not started)
  progressPercentage?: number;
  // Compact mode — smaller title for constrained widths (e.g. horizontal scroll cards)
  compact?: boolean;
  // Pressable implementation, forwarded to BaseCard. Rows rendered inside the
  // article reader must pass react-native-gesture-handler's — see BaseCardProps.
  PressableComponent?: ComponentType<PressableLikeProps>;
  /** The article the audio player is on: its title lights up. */
  isNowPlaying?: boolean;
  trailingAction?: ReactNode;
}

export const PlaylistItemCard = memo(
  ({
    title,
    secondaryText,
    onPress,
    onPressIn,
    editMode = false,
    onDelete,
    dragHandleProps,
    isBeingDragged = false,
    imageUrl,
    articleId,
    progressPercentage,
    compact = false,
    PressableComponent,
    isNowPlaying = false,
    trailingAction,
  }: PlaylistItemCardProps) => {
    const colors = useColors();
    const { crowded, wrapArticleText: wrapText } = useTextLayout();
    // In a narrow text column, put the cover and bookmark above the title.
    const stacked = crowded && !!imageUrl;

    const hasProgress = progressPercentage !== undefined && progressPercentage > 0;

    const liftStyle = useDragLift(isBeingDragged);

    return (
      <Animated.View style={[styles.cardContainer, compact && styles.railContainer, liftStyle]}>
        {/* Drag Handle - shows on left in edit mode */}
        {editMode && dragHandleProps && (
          <DragHandle
            accessibilityLabel={fillTemplate(STRINGS.PLAYLIST_A11Y_REORDER_ARTICLE, { title })}
            {...dragHandleProps}
          />
        )}

        <View style={styles.cardWrapper}>
          <BaseCard
            contentStyle={compact ? styles.railFill : undefined}
            // A dragged card passes over its neighbours, which are the same surface.
            style={[
              compact && styles.railFill,
              isBeingDragged && { backgroundColor: colors.elevation3 },
            ]}
            onPress={editMode ? undefined : onPress}
            onPressIn={editMode ? undefined : onPressIn}
            PressableComponent={PressableComponent}
            trailingAction={
              !editMode && trailingAction ? (
                <View
                  pointerEvents="box-none"
                  style={[styles.actionContainer, stacked && styles.topAction]}
                >
                  {trailingAction}
                </View>
              ) : null
            }
          >
            <View
              style={[
                styles.cardContent,
                compact && styles.railFill,
                hasProgress && styles.withProgress,
                !imageUrl && !stacked && styles.textOnly,
                !editMode && !!trailingAction && !stacked && styles.contentWithAction,
                stacked && styles.stackedCard,
              ]}
            >
              {/* Article thumbnail - bookmarks style */}
              {imageUrl && (
                <View style={styles.imageContainer}>
                  <EnhancedImage
                    source={imageUrl}
                    style={styles.thumbnailImage}
                    transition={TIMING_CONSTANTS.TRANSITION_DELAY}
                    recyclingKey={articleId ? `article-${articleId}` : imageUrl}
                  />
                </View>
              )}

              <View style={!stacked && styles.contentWrapper}>
                <View style={styles.textContent}>
                  {/* Ink only, no opacity: a faded heading slips under AA. The
                      `live` colour marks the article the player is on. */}
                  <ThemedText
                    colorName={isNowPlaying ? 'live' : 'text'}
                    style={styles.titleText}
                    type={compact ? 'body' : 'heading3'}
                    weight={compact ? 'semibold' : undefined}
                    numberOfLines={wrapText || editMode ? undefined : 2}
                    ellipsizeMode="tail"
                  >
                    {title}
                  </ThemedText>
                  <View style={styles.secondaryRow}>
                    <ThemedText
                      skipDefaultColor
                      colorName="secondaryText"
                      numberOfLines={wrapText || editMode ? undefined : 1}
                      ellipsizeMode="tail"
                      style={styles.secondaryText}
                      type="label"
                    >
                      {secondaryText}
                    </ThemedText>
                  </View>
                </View>
              </View>
            </View>

            {/* Reading progress, along the foot of the card */}
            {hasProgress && (
              <ProgressBar
                progress={progressPercentage}
                height={LAYOUT.SPACING.TINY}
                fillColor={colors.readingProgressIndicator}
                backgroundColor={colors.readingProgressBackground}
                style={imageUrl ? styles.progressBar : styles.progressBarTextOnly}
              />
            )}
          </BaseCard>
        </View>

        {/* Delete Button - shows on right in edit mode */}
        {editMode && onDelete && (
          // A bare glyph. As a filled red disc it repeated down the list and was
          // the loudest thing on the screen, for its least common action.
          <GlyphButton
            accessibilityLabel={fillTemplate(STRINGS.PLAYLIST_A11Y_REMOVE_ARTICLE, { title })}
            color={colors.error}
            hapticType="selection"
            hitSlop={0}
            icon="trash-outline"
            size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            style={styles.deleteButton}
            onPress={onDelete}
          />
        )}
      </Animated.View>
    );
  },
);

PlaylistItemCard.displayName = 'PlaylistItemCard';

const styles = StyleSheet.create({
  cardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  cardWrapper: {
    flex: 1,
  },
  // A rail stretches every slot to its tallest card, but a card only takes that
  // height if each layer down to its content agrees to grow. Without these a
  // one-line title sat 4pt shorter than the two-line title beside it, and the
  // row of cards had a ragged bottom edge.
  railContainer: {
    flexGrow: 1,
    alignItems: 'stretch',
  },
  railFill: {
    flexGrow: 1,
  },
  cardContent: {
    flexDirection: 'row',
    minHeight: LAYOUT.CARD.HEIGHT.LIST_ITEM,
    padding: LAYOUT.SPACING.SMALL, // 2025: tighter padding for compact list items
    alignItems: 'center',
  },
  stackedCard: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: LAYOUT.SPACING.SMALL,
    padding: LAYOUT.CARD.PADDING.COMPACT,
  },
  topAction: {
    top: LAYOUT.SPACING.SMALL,
    height: MIN_TOUCH_TARGET.MEDIUM,
  },
  // Room for the bar with the card's own padding under and over it.
  withProgress: { paddingBottom: LAYOUT.SPACING.SMALL * 2 + LAYOUT.PROGRESS_BAR.HEIGHT },
  // Text at the edge needs more air than a thumbnail nested in the corner.
  textOnly: { paddingStart: LAYOUT.SPACING.LARGE },
  contentWithAction: {
    paddingEnd: MIN_TOUCH_TARGET.MEDIUM + LAYOUT.SPACING.SMALL,
  },
  contentWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  textContent: {
    justifyContent: 'center',
  },
  titleText: {
    marginBottom: LAYOUT.SPACING.TINY,
    letterSpacing: TEXT_STYLES.CARD_TITLE.letterSpacing,
  },
  secondaryText: {
    fontFamily: FONTS.ENGLISH,
    letterSpacing: TEXT_STYLES.AUTHOR_BYLINE.letterSpacing,
    flex: 1,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
  },
  // Inside the card on its padding, under the text. On the bottom edge itself the
  // corners cut the bar to a sliver, and on a light page it hung off the card.
  progressBar: {
    position: 'absolute',
    bottom: LAYOUT.SPACING.SMALL,
    left: LAYOUT.SPACING.SMALL,
    right: LAYOUT.SPACING.SMALL,
    width: 'auto',
  },
  progressBarTextOnly: {
    position: 'absolute',
    bottom: LAYOUT.SPACING.SMALL,
    left: LAYOUT.SPACING.LARGE,
    right: LAYOUT.SPACING.LARGE,
    width: 'auto',
  },
  actionContainer: {
    position: 'absolute',
    end: LAYOUT.SPACING.TINY,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  // The glyph ends on the page gutter, as the drag handle starts on it.
  deleteButton: {
    alignItems: 'flex-end',
    height: MIN_TOUCH_TARGET.LARGE,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
  imageContainer: {
    marginEnd: LAYOUT.SPACING.MEDIUM,
  },
  thumbnailImage: {
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    height: LAYOUT.CARD.IMAGE.THUMBNAIL.HEIGHT,
    width: LAYOUT.CARD.IMAGE.THUMBNAIL.WIDTH,
  },
});
