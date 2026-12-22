import { memo, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BaseCard, ProgressBar } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { EnhancedImage, GlyphButton } from '@/components/ui';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useDragLift } from '@/hooks/cards';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import type { PressableLikeProps } from '@/types/ui/base.types';
import { fillTemplate } from '@/utils/fillTemplate';

import { DragHandle, type DragHandleProps } from './DragHandle';
import { NowPlayingLevels } from './NowPlayingLevels';

const TITLE_LINES = 2;
/** A touch target's empty margin around its glyph, so the glyph ends on the gutter. */
const CONTROL_INSET = (MIN_TOUCH_TARGET.MEDIUM - LAYOUT.BUTTON.ICON_SIZE.MEDIUM) / 2;

interface PlaylistItemCardProps {
  title: string;
  secondaryText: string;
  onPress?: () => void;
  onPressIn?: () => void;
  editMode?: boolean;
  onDelete?: () => void;
  dragHandleProps?: DragHandleProps;
  isBeingDragged?: boolean;
  imageUrl: string | number;
  articleId?: number;
  /** How far the learner has read. Nothing is drawn at 0. */
  progressPercentage?: number;
  /** Rows inside the article reader must pass `ReaderPressable` — see BaseCardProps. */
  PressableComponent?: ComponentType<PressableLikeProps>;
  /** The article the audio player is on: its title lights up under the level bars. */
  isNowPlaying?: boolean;
  trailingAction?: ReactNode;
}

/**
 * A text in a list: its cover, title and byline, straight on the page.
 *
 * The row owns the screen gutter, so its press wash runs edge to edge; a list
 * of these takes no horizontal padding of its own. There is no card and no
 * divider: the column of covers is what holds the list together, and boxing
 * every row made ten equal slabs of it.
 */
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
    progressPercentage = 0,
    PressableComponent,
    isNowPlaying = false,
    trailingAction,
  }: PlaylistItemCardProps) => {
    const colors = useColors();
    const { crowded, wrapArticleText } = useTextLayout();
    const liftStyle = useDragLift(isBeingDragged);
    // Two controls and a cover leave large text a column a few letters wide.
    const showCover = !(crowded && editMode);

    return (
      <Animated.View
        style={[
          styles.row,
          isBeingDragged && [styles.lifted, { backgroundColor: colors.elevation3 }],
          liftStyle,
        ]}
      >
        <BaseCard
          contentStyle={[styles.content, isBeingDragged && styles.liftedContent]}
          elevation="none"
          pressFeedback="highlight"
          style={styles.surface}
          accessibilityState={isNowPlaying ? { selected: true } : undefined}
          onPress={editMode ? undefined : onPress}
          onPressIn={editMode ? undefined : onPressIn}
          PressableComponent={PressableComponent}
        >
          {showCover && (
            <View style={styles.cover}>
              <EnhancedImage
                source={imageUrl}
                style={styles.image}
                transition={TIMING_CONSTANTS.TRANSITION_DELAY}
                recyclingKey={articleId ? `article-${articleId}` : String(imageUrl)}
              />
              {isNowPlaying && <NowPlayingLevels />}
            </View>
          )}

          <View style={styles.text}>
            {/* Ink only, no opacity: a faded heading slips under AA. */}
            <ThemedText
              colorName={isNowPlaying ? 'live' : 'text'}
              type="bodyBold"
              style={styles.title}
              numberOfLines={wrapArticleText ? undefined : TITLE_LINES}
            >
              {title}
            </ThemedText>
            <ThemedText type="caption" numberOfLines={wrapArticleText ? undefined : 1}>
              {secondaryText}
            </ThemedText>
            {progressPercentage > 0 && (
              <ProgressBar
                progress={progressPercentage}
                height={LAYOUT.SPACING.HALF_TINY}
                fillColor={colors.readingProgressIndicator}
                backgroundColor={colors.readingProgressBackground}
                style={styles.progress}
              />
            )}
          </View>

          {/* Holds the controls' room inside the row, which is the press target. */}
          {(editMode || trailingAction) && (
            <View style={editMode ? styles.editControlsRoom : styles.actionRoom} />
          )}
        </BaseCard>

        {/* Both edit controls sit at the end, so the covers and titles stay where
            they are when Edit is turned on and off. */}
        {editMode ? (
          <View style={[styles.controls, isBeingDragged && styles.liftedControls]}>
            {onDelete && (
              <GlyphButton
                accessibilityLabel={fillTemplate(STRINGS.PLAYLIST_A11Y_REMOVE_ARTICLE, { title })}
                color={colors.secondaryText}
                hapticType="selection"
                hitSlop={0}
                icon="trash-outline"
                size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
                style={styles.control}
                onPress={onDelete}
              />
            )}
            {dragHandleProps && (
              <DragHandle
                accessibilityLabel={fillTemplate(STRINGS.PLAYLIST_A11Y_REORDER_ARTICLE, { title })}
                {...dragHandleProps}
              />
            )}
          </View>
        ) : (
          trailingAction && (
            <View pointerEvents="box-none" style={styles.controls}>
              {trailingAction}
            </View>
          )
        )}
      </Animated.View>
    );
  },
);

PlaylistItemCard.displayName = 'PlaylistItemCard';

const styles = StyleSheet.create({
  row: { justifyContent: 'center' },
  // Off the gutters while it is carried, with its content held in place.
  lifted: {
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    marginHorizontal: LAYOUT.SPACING.SMALL,
  },
  liftedContent: { paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING - LAYOUT.SPACING.SMALL },
  liftedControls: {
    end: LAYOUT.SCREEN_HORIZONTAL_PADDING - CONTROL_INSET - LAYOUT.SPACING.SMALL,
  },
  surface: {
    backgroundColor: 'transparent',
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.MEDIUM,
    minHeight: LAYOUT.CARD.HEIGHT.ARTICLE_ROW,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingVertical: LAYOUT.SPACING.MEDIUM / 2,
  },
  cover: {
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
    height: LAYOUT.CARD.IMAGE.ARTICLE_ROW,
    overflow: 'hidden',
    width: LAYOUT.CARD.IMAGE.ARTICLE_ROW,
  },
  image: {
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
    height: '100%',
    width: '100%',
  },
  text: {
    flex: 1,
    gap: LAYOUT.SPACING.HALF_TINY,
  },
  // Two lines and the byline fit the row's minimum, so every row is one height
  // and a title that wraps beside the edit controls moves nothing below it.
  title: { lineHeight: LAYOUT.TYPOGRAPHY.SCALE.MEDIUM + LAYOUT.SPACING.TINY },
  progress: { marginTop: LAYOUT.SPACING.TINY },
  actionRoom: { width: MIN_TOUCH_TARGET.MEDIUM - CONTROL_INSET - LAYOUT.SPACING.SMALL },
  editControlsRoom: { width: MIN_TOUCH_TARGET.MEDIUM * 2 - CONTROL_INSET - LAYOUT.SPACING.SMALL },
  controls: {
    alignItems: 'center',
    bottom: 0,
    end: LAYOUT.SCREEN_HORIZONTAL_PADDING - CONTROL_INSET,
    flexDirection: 'row',
    position: 'absolute',
    top: 0,
  },
  control: {
    alignItems: 'center',
    height: MIN_TOUCH_TARGET.LARGE,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
});
