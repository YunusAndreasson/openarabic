import { BaseCard, ProgressBar } from '@/components/common';
import { memo, useMemo } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/primitives/ThemedText';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { EnhancedImage, GlyphButton, IconButton } from '@/components/ui';
import { TIMING_CONFIG, TIMING_CONSTANTS } from '@/constants/animation';
import { ICON_BUTTON_SIZES } from '@/constants/iconButton';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useIsTabBarHidden } from '@/hooks/ui/useTabBarAutoHide';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { updateMiniPlayerHeight } from '@/hooks/audio/useMiniPlayerHeight';
import { isInkTint, tonalSurface, withOpacity } from '@/utils/colorUtils';
import { formatSecondsToClock, safePercent } from '@/utils/dateTimeUtils';
import { generateStorageUrl } from '@/utils/storageUtils';
import { getAuthorDisplayName } from '@/utils/stringUtils';

/**
 * Where the player card is mounted.
 *
 * - `root`  — the app-wide floating overlay, sits above the native tab bar.
 * - `screen` — mounted inside a screen presented as a native modal (the article
 *   reader). Such a screen lives in its own view controller above the root React
 *   view, so the root overlay can never draw on top of it, and it has no tab bar
 *   to clear.
 */
export type MiniPlayerPlacement = 'root' | 'screen';

export interface MiniPlayerProps {
  /**
   * Where the card is mounted — drives the bottom offset and the surface.
   * Defaults to `root`.
   */
  placement?: MiniPlayerPlacement;
  /** Current article being played */
  article: {
    id: number;
    title: string;
    author: string;
    category: string;
    image_url: string;
  };
  /** Sleep timer active state */
  isTimerActive: boolean;
  /** Audio progress information */
  position: number;
  duration: number;
  /** Queue position information for playlists */
  queuePosition?: {
    current: number;
    total: number;
  };
  /** True while the track is playing or still loading — the primary control reads Pause. */
  isPlaying: boolean;
  /** Pause the track in place, or resume it. */
  onTogglePause: () => void;
  /** Stop and clear the queue. Offered while paused. */
  onStop: () => void;
  /** Open speed, audio language and sleep timer. */
  onOptionsPress: () => void;
  /**
   * Open the playing article. Absent when that article's reader is the screen
   * this player sits on, so the body is not a button that leads back to itself.
   */
  onOpenArticle?: () => void;
}

// Layout constants
const MINI_PLAYER_HEIGHT = LAYOUT.CARD.HEIGHT.MINI_PLAYER;
const PROGRESS_HEIGHT = LAYOUT.PROGRESS_BAR.HEIGHT / 2;

function handleMiniPlayerLayout(event: LayoutChangeEvent): void {
  updateMiniPlayerHeight(event.nativeEvent.layout.height);
}

// Custom memo comparison — keeps the one optimization React Compiler can't do:
// skip re-renders for sub-second position changes (position updates 2x/sec but display shows seconds)
const MiniPlayerComparison = (prev: MiniPlayerProps, next: MiniPlayerProps): boolean => {
  if (prev.article.id !== next.article.id) return false;
  if (prev.article.title !== next.article.title) return false;
  if (prev.placement !== next.placement) return false;
  if (prev.isPlaying !== next.isPlaying) return false;
  if ((prev.onOpenArticle === undefined) !== (next.onOpenArticle === undefined)) return false;
  if (prev.isTimerActive !== next.isTimerActive) return false;
  if (prev.duration !== next.duration) return false;
  if (Math.floor(prev.position) !== Math.floor(next.position)) return false;
  if (
    prev.queuePosition?.current !== next.queuePosition?.current ||
    prev.queuePosition?.total !== next.queuePosition?.total
  ) {
    return false;
  }
  return true;
};

const MiniPlayerComponent = ({
  placement = 'root',
  article,
  isTimerActive,
  position,
  duration,
  queuePosition,
  isPlaying,
  onTogglePause,
  onStop,
  onOptionsPress,
  onOpenArticle,
}: MiniPlayerProps) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isTabBarHidden = useIsTabBarHidden();
  const { crowded } = useTextLayout();
  const { handlePress: handleOpenArticle } = useButtonPress({ onPress: onOpenArticle });

  // Float above the native tab bar. `insets.bottom` covers the home-indicator
  // area on iOS; `BOTTOM_BAR.HEIGHT` is the tab bar's own intrinsic height.
  // Inside a modal screen there is no tab bar, so only the inset is cleared —
  // and neither is there one to clear while the tab bar is scrolled away, or
  // the player would hang over an empty strip where the bar used to be. This
  // overlay is mounted next to the navigator, not inside it, so nothing else
  // moves it.
  const hasTabBarBelow = placement !== 'screen' && !isTabBarHidden;
  const containerBottom = hasTabBarBelow
    ? insets.bottom + LAYOUT.BOTTOM_BAR.HEIGHT + LAYOUT.SPACING.SMALL
    : insets.bottom + LAYOUT.SPACING.SMALL;

  // React Compiler auto-memoizes these derivations
  const imageUrl = generateStorageUrl('images', article.image_url);
  const progressPercentage = safePercent(position, duration);
  const timeDisplay = `${formatSecondsToClock(position)} / ${formatSecondsToClock(duration)}`;
  const queueDisplay =
    queuePosition && queuePosition.total > 1
      ? `${queuePosition.current}/${queuePosition.total}`
      : null;

  // Play/pause is what this card is for, so it alone takes the solid tint. The
  // controls beside it are bare glyphs on the card. A running timer is something
  // happening now, so its glyph takes the colour the progress bar has, and in the
  // theme where that is the ink, the plate the selected tab has.
  const timerPlate =
    isTimerActive && isInkTint(colors)
      ? tonalSurface(colors.elevation2, colors.live).backgroundColor
      : undefined;
  const containerStyle = useMemo(
    () => [styles.container, { bottom: containerBottom }],
    [containerBottom],
  );

  // The page goes on scrolling under the player and showed in slices through the
  // gap below it. It fades into the page instead. Not over an iOS tab bar, which
  // is glass and expects the page underneath.
  const hasScrim = Platform.OS === 'android' || !hasTabBarBelow;

  const nowPlaying = (
    <>
      {/* Artwork Thumbnail */}
      <View style={styles.artworkContainer}>
        <EnhancedImage
          source={imageUrl}
          style={getArtworkStyle(colors.elevation0)}
          transition={TIMING_CONSTANTS.TRANSITION_DELAY}
          recyclingKey={`miniplayer-${article.id}`}
        />
      </View>

      {/* Text Content Column */}
      <View style={styles.textColumn}>
        <ThemedText
          type="bodyBold"
          numberOfLines={crowded ? 2 : 1}
          ellipsizeMode="tail"
          // Android's default evens the lines out, which left "Teaching" alone on
          // the first one and cut the title sooner.
          textBreakStrategy="simple"
        >
          {article.title}
        </ThemedText>

        {/* One line: what is playing gives way first, the clock never does. At
            large text sizes there is no room for both, and they stack. */}
        <View style={crowded ? styles.metadataStacked : styles.metadata}>
          <ThemedText
            colorName="secondaryText"
            style={!crowded && styles.byline}
            type="caption"
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {getAuthorDisplayName(article.author) || article.category}
          </ThemedText>
          <View style={styles.playback}>
            {/* A track still loading has no length: "0:00 / 0:00" said it was empty. */}
            {duration > 0 && (
              <ThemedText colorName="secondaryText" style={styles.clock} type="caption">
                {timeDisplay}
              </ThemedText>
            )}
            {queueDisplay && (
              <ThemedText colorName="secondaryText" style={styles.clock} type="caption">
                {queueDisplay}
              </ThemedText>
            )}
          </View>
        </View>
      </View>
    </>
  );

  const inner = (
    // The miniplayer must remain readable over arbitrary scrolling content.
    // Native liquid glass and its tint are intentionally not used here:
    // UIGlassEffect can still resolve nearly clear depending on what it
    // samples, so only a real opaque surface provides a contrast guarantee —
    // hence `elevation2` rather than the plain card fill, with a hairline border
    // and a shadow to keep its edge over cards of the same shade.
    <BaseCard testID="mini-player-surface" surface="elevation2" elevation="floating" bordered>
      {/* Main Content Row */}
      <View style={styles.contentRow}>
        {/* The artwork and text open the article. Only they do: making the
            whole card the button would fold the two controls into it for a
            screen reader. On the article's own reader there is nowhere to go,
            so it is plain content there. */}
        {onOpenArticle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={article.title}
            accessibilityHint={STRINGS.MINI_PLAYER_OPEN_ARTICLE_HINT}
            onPress={handleOpenArticle}
            style={nowPlayingPressableStyle}
            testID="mini-player-open-article"
          >
            {nowPlaying}
          </Pressable>
        ) : (
          <View style={styles.nowPlaying}>{nowPlaying}</View>
        )}

        {/* Controls. Play/pause and the options keep their places. Stop joins
            them on the inner side once the sound is paused — the moment a
            listener may want to put it away. */}
        <View style={styles.controlsContainer}>
          {!isPlaying && (
            <GlyphButton
              icon="stop"
              onPress={onStop}
              color={colors.secondaryText}
              size={LAYOUT.BUTTON.ICON_SIZE.LARGE}
              hapticType="light"
              style={ICON_BUTTON_SIZES.medium.container}
              accessibilityLabel={STRINGS.ARTICLE_STOP_LISTENING_A11Y}
            />
          )}
          <GlyphButton
            icon={isTimerActive ? 'timer' : 'options-outline'}
            onPress={onOptionsPress}
            color={isTimerActive ? colors.live : colors.secondaryText}
            size={LAYOUT.BUTTON.ICON_SIZE.LARGE}
            hapticType="light"
            style={getOptionsStyle(timerPlate)}
            accessibilityLabel={
              isTimerActive ? STRINGS.PLAYBACK_OPTIONS_TIMER_ON_A11Y : STRINGS.PLAYBACK_OPTIONS_A11Y
            }
          />
          <IconButton
            icon={isPlaying ? 'pause' : 'play'}
            onPress={onTogglePause}
            iconSize={LAYOUT.BUTTON.ICON_SIZE.LARGE}
            hapticType="light"
            accessibilityLabel={
              isPlaying ? STRINGS.MINI_PLAYER_PAUSE_A11Y : STRINGS.MINI_PLAYER_RESUME_A11Y
            }
          />
        </View>
      </View>

      {/* Progress Bar - at bottom */}
      <View style={styles.progressContainer} pointerEvents="none">
        <ProgressBar
          progress={progressPercentage}
          height={PROGRESS_HEIGHT}
          fillColor={colors.live}
          backgroundColor={colors.border}
        />
      </View>
    </BaseCard>
  );

  return (
    <Animated.View
      entering={FadeInDown.delay(TIMING_CONSTANTS.TRANSITION_DELAY).duration(
        TIMING_CONFIG.GENTLE.duration,
      )}
      exiting={FadeOutDown.duration(TIMING_CONFIG.MEDIUM.duration)}
      style={containerStyle}
      onLayout={handleMiniPlayerLayout}
    >
      {hasScrim && (
        <View
          pointerEvents="none"
          style={getScrimStyle(
            colors.background,
            hasTabBarBelow ? LAYOUT.SPACING.TINY : containerBottom,
          )}
        />
      )}
      {inner}
    </Animated.View>
  );
};

export const MiniPlayer = memo<MiniPlayerProps>(MiniPlayerComponent, MiniPlayerComparison);

MiniPlayer.displayName = 'MiniPlayer';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    right: LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },

  scrim: {
    position: 'absolute',
    top: 0,
    left: -LAYOUT.SCREEN_HORIZONTAL_PADDING,
    right: -LAYOUT.SCREEN_HORIZONTAL_PADDING,
  },

  contentRow: {
    minHeight: MINI_PLAYER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },

  nowPlaying: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },

  pressed: LAYOUT.COMMON_STYLES.PRESSED,

  textColumn: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },

  metadata: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
  },

  metadataStacked: {
    alignItems: 'flex-start',
  },

  byline: {
    flexShrink: 1,
  },

  playback: {
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
  },

  clock: {
    fontVariant: ['tabular-nums'],
  },

  controlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.TINY,
    marginLeft: LAYOUT.SPACING.SMALL,
  },

  // Along the card's foot, from the artwork's edge to the button's: a bar that
  // ran on into a rounded corner would be cut to a sliver there.
  progressContainer: {
    position: 'absolute',
    bottom: LAYOUT.SPACING.TINY,
    left: LAYOUT.SPACING.MEDIUM,
    right: LAYOUT.SPACING.MEDIUM,
    height: PROGRESS_HEIGHT,
  },

  artworkContainer: {
    marginRight: LAYOUT.SPACING.MEDIUM,
  },

  artwork: {
    width: LAYOUT.CARD.IMAGE.MINI_PLAYER_ARTWORK,
    height: LAYOUT.CARD.IMAGE.MINI_PLAYER_ARTWORK,
    borderRadius: LAYOUT.BORDER_RADIUS.SMALL,
  },
});

/** The slot shows its own shade while a cover loads, or when a text has none. */
const getArtworkStyle = (slot: string): StyleProp<ViewStyle> => [
  styles.artwork,
  { backgroundColor: slot },
];

const getOptionsStyle = (plate: string | undefined): StyleProp<ViewStyle> => [
  ICON_BUTTON_SIZES.medium.container,
  { backgroundColor: plate },
];

/** `drop` is how far below the player the page still shows. */
const getScrimStyle = (page: string, drop: number): StyleProp<ViewStyle> => [
  styles.scrim,
  {
    bottom: -drop,
    backgroundImage: `linear-gradient(to bottom, ${withOpacity(page, 0)}, ${page} 60%)`,
  },
];

const nowPlayingPressableStyle = ({ pressed }: PressableStateCallbackType) => [
  styles.nowPlaying,
  pressed && styles.pressed,
];
