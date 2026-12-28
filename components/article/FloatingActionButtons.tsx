import { GlassIconButton } from '@/components/ui';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';

// Gesture-handler's Pressable, as everywhere in the reader — see ReaderPressable.
import { ReaderPressable } from './ReaderPressable';

/** Liquid glass does not draw inside a fading parent, and brings itself in. */
const FADES_IN = !isLiquidGlassAvailable();
/** How far along the photograph is when the page behind is dim enough to draw over. */
const SHOWN_FROM = 0.6;

export interface FloatingActionButtonsProps {
  /** 0 as the reader opens over the page behind it, 1 once it covers that page. */
  arrival: SharedValue<number>;
  /** Open reading size and face. */
  onTextOptions: () => void;
  onShare?: () => void;
  isInReadingList: boolean;
  onToggleReadingList?: () => Promise<void>;
  onClose: () => void;
  /** This article is playing through the MiniPlayer */
  isListening: boolean;
  /** This article's audio is loading into the MiniPlayer */
  isListenLoading: boolean;
  onToggleListen: () => void;
}

interface ReaderCloseButtonProps {
  onClose: () => void;
}

/**
 * The reader's way out, top left.
 *
 * Its own export because the reader's loading and error states need it too: the
 * reader is a `fullScreenModal` with its swipe-down exit turned off, so on iOS a
 * state without this button had no way out at all.
 */
export const ReaderCloseButton = ({ onClose }: ReaderCloseButtonProps) => {
  const insets = useSafeAreaInsets();

  // Clear of the status bar on both platforms.
  //
  // iOS used to hardcode a 16px offset here, on the reasoning that these sit
  // at the screen corners while the dynamic island is centred. That only held
  // while the reader was a pageSheet — the sheet is itself inset below the
  // status bar, so 16px from ITS top was already clear. The reader is now
  // `fullScreenModal` (it had to be, so the word card could scroll without
  // dragging the article away), and 16px from the true screen top put Close,
  // Listen and Add-to-playlist underneath the status bar — with the swipe-down
  // exit gone too, that left no way out of an article at all.
  //
  // No zIndex, here or on the action row: every place this renders, it is the
  // sibling after what it floats over, and the word sheet that must cover it
  // sets none — a zIndex would lift these buttons over its backdrop.
  const closeButtonStyle = {
    position: 'absolute' as const,
    top: insets.top,
    left: LAYOUT.SPACING.LARGE,
  };

  return (
    <GlassIconButton
      accessibilityLabel={STRINGS.ARTICLE_CLOSE_A11Y}
      // Closing a screen is silent everywhere: see utils/haptics.
      hapticType="none"
      hitSlop={LAYOUT.HIT_SLOP.MEDIUM}
      icon="close"
      iconSize={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
      PressableComponent={ReaderPressable}
      style={closeButtonStyle}
      onPress={onClose}
    />
  );
};

ReaderCloseButton.displayName = 'ReaderCloseButton';

/**
 * Floating action buttons component positioned over parallax header
 * Holds the reader’s close, listen, text, share and playlist controls.
 */
export const FloatingActionButtons = memo<FloatingActionButtonsProps>(
  ({
    arrival,
    isInReadingList,
    onToggleReadingList,
    onClose,
    isListening,
    isListenLoading,
    onToggleListen,
    onShare,
    onTextOptions,
  }) => {
    const insets = useSafeAreaInsets();
    // With the photograph, not with a clock of their own: that one ran out while the
    // photograph was still being drawn, and left them on top of the title behind.
    const arrivalStyle = useAnimatedStyle(() => ({
      opacity: FADES_IN ? interpolate(arrival.get(), [SHOWN_FROM, 1], [0, 1], 'clamp') : 1,
    }));

    // Level with ReaderCloseButton, which explains the offset
    const actionButtonsStyle = {
      position: 'absolute' as const,
      top: insets.top,
      right: LAYOUT.SPACING.LARGE,
      flexDirection: 'row' as const,
      gap: LAYOUT.SPACING.TINY,
    };

    // Listen only starts playback. Once this article is loading or playing, the
    // MiniPlayer at the foot of the reader is the control — it has the stop,
    // the progress and the sleep timer. This button used to turn into a second
    // stop at the top of the same screen, beside the MiniPlayer's own.
    const isPlayingHere = isListening || isListenLoading;

    return (
      <Animated.View style={[StyleSheet.absoluteFill, arrivalStyle]} pointerEvents="box-none">
        <ReaderCloseButton onClose={onClose} />

        <View style={actionButtonsStyle}>
          {/* No hitSlop on adjacent buttons: 12px slop would overlap the 4px
              gap and let the later sibling claim taps on its neighbour's edge.
              All buttons already meet the 44px minimum touch target. */}
          {/* Listen disappears on press. Keep it at the leading edge so
              Share and Save stay put, including on a second quick tap. */}
          {!isPlayingHere && (
            <GlassIconButton
              accessibilityLabel={STRINGS.ARTICLE_LISTEN_A11Y}
              icon="play"
              iconSize={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
              PressableComponent={ReaderPressable}
              onPress={onToggleListen}
            />
          )}
          <GlassIconButton
            accessibilityLabel={STRINGS.ARABIC_FONT}
            icon="text"
            iconSize={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            PressableComponent={ReaderPressable}
            onPress={onTextOptions}
          />
          {onShare && (
            <GlassIconButton
              accessibilityLabel={STRINGS.SHARE_ARTICLE}
              icon="share-outline"
              iconSize={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
              PressableComponent={ReaderPressable}
              onPress={onShare}
            />
          )}

          {onToggleReadingList && (
            <GlassIconButton
              accessibilityLabel={
                isInReadingList
                  ? STRINGS.ARTICLE_REMOVE_FROM_READ_LATER_A11Y
                  : STRINGS.ARTICLE_ADD_TO_READ_LATER_A11Y
              }
              accessibilityState={{ selected: isInReadingList }}
              active={isInReadingList}
              icon={isInReadingList ? 'bookmark' : 'bookmark-outline'}
              iconSize={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
              PressableComponent={ReaderPressable}
              onPress={() => void onToggleReadingList()}
            />
          )}
        </View>
      </Animated.View>
    );
  },
);

FloatingActionButtons.displayName = 'FloatingActionButtons';
