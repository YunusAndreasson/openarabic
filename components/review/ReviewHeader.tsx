import { Icon } from '@/components/ui';
import { ThemedText } from '@/components/primitives/ThemedText';
import { ProgressBar } from '@/components/common';
import { Pressable, StyleSheet, View } from 'react-native';

import { TIMING_CONFIG } from '@/constants/animation';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useButtonPress } from '@/hooks/ui/useButtonPress';
import { mixColors } from '@/utils/colorUtils';

// Close is a bare glyph in a 44pt box — the Apple HIG minimum tap target
// (Material prefers 48dp) — so the box needs no hitSlop and paints nothing.
//
// It used to be a `GlassIconButton`: a filled 44pt circle. Beside a thin
// progress bar that made the exit the heaviest thing in the header, on a screen
// whose subject is the card below it. The reference this follows (edenmind's
// review screen) draws the same control as an X and nothing else.
//
// It is the only control up here. The header used to carry a mic beside it,
// wearing three hats at once — a session mute, a "still downloading" notice and
// a dormant offer that opened the voice pitch — none of which the learner had
// asked for at the moment they were trying to recall a word. Voice is now
// entirely a bottom-band act: "Speak to answer" opens the mic when it is
// tapped, and not tapping it is the mute. Nothing was left for a second glyph
// to say, so the chrome is a progress bar and the way out.
//
// There used to be a third thing: an "N in a row" run counter in success green,
// with a haptic at 3, 8, 13… It re-animated on every correct card, counted
// re-asks of words just restudied and "Barely" passes as part of the run, and
// buzzed a second time for a grade already felt. A scoreboard beside the
// progress bar, reporting a flattering number — gone.

/** Tint mixed into the elevation surface to make the progress track visible. */
const TRACK_TINT = 0.15;
const reviewedCount = STRINGS.METRIC_WORDS_REVIEWED;
const sessionProgressLabel = STRINGS.SESSION_PROGRESS_A11Y;

const STATIC_STYLES = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    height: MIN_TOUCH_TARGET.MEDIUM, // 44px - fits the tap-target-sized close box
    // The screen's frame: the same inset as the card and the action band in
    // app/review.tsx, so the bar starts on the card's left edge and the close
    // box ends on its right.
    paddingHorizontal: LAYOUT.SPACING.XLARGE,
    width: '100%',
    zIndex: LAYOUT.Z_INDEX.HEADER,
  },
  progressContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.MEDIUM,
    marginRight: LAYOUT.SPACING.LARGE,
  },
  track: { flex: 1 },
  count: { maxWidth: '60%', fontVariant: ['tabular-nums'] },
  // The glyph sits at the box's outer edge, which is the card's edge below it.
  close: {
    alignItems: 'flex-end',
    height: MIN_TOUCH_TARGET.MEDIUM,
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
  },
  closePressed: LAYOUT.COMMON_STYLES.PRESSED,
});

/** Progress track thickness. Thin enough to read as chrome beside a bare glyph. */
const PROGRESS_HEIGHT = LAYOUT.SPACING.SMALL - LAYOUT.SPACING.HALF_TINY; // 6

interface ReviewHeaderProps {
  progress: number;
  maxProgress: number;
  onClose?: () => void;
  /** Unique words answered this session, including misses awaiting a repeat. */
  wordsDone?: number;
  sessionSize?: number;
}

export const ReviewHeader = ({
  progress,
  maxProgress,
  onClose,
  wordsDone = 0,
  sessionSize = 0,
}: ReviewHeaderProps) => {
  const colors = useColors();

  const displayProgress = Math.max(progress, maxProgress);

  // The close haptic lives on the button rather than in useReview's handleClose:
  // that exit is also reached from the completion screen's ThemedButtons, which
  // fire their own, so keeping it in the hook buzzed Continue twice in one tick.
  //
  // `selection` is tier 0 in utils/haptics. Leaving the session is navigation,
  // and a session where the chrome buzzes as hard as a grade has no room left
  // to mark the grade.
  //
  // No scale on press, the same call `HeaderIconButton` makes: a control that
  // shrinks inside the header reads as loose. Pressed opacity answers
  // the tap; a ripple, centred on the box, would miss the glyph at its edge.
  const { handlePress: handleClose } = useButtonPress({
    onPress: () => onClose?.(),
    hapticType: 'selection',
  });

  return (
    <View style={STATIC_STYLES.header}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={sessionProgressLabel(Math.round(displayProgress), wordsDone)}
        style={STATIC_STYLES.progressContainer}
      >
        {/* Above 100 words, a whole percentage point can span several grades. */}
        {sessionSize > 100 && (
          <ThemedText
            type="caption"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={STATIC_STYLES.count}
          >
            {reviewedCount(wordsDone)}
          </ThemedText>
        )}
        {/* Deliberately thinner than the ProgressBar default (12), which beside
            a bare glyph would be the header's loudest element and read as a
            control rather than as chrome. */}
        <View style={STATIC_STYLES.track}>
          <ProgressBar
            animationDuration={TIMING_CONFIG.PROGRESS.duration}
            progress={displayProgress}
            height={PROGRESS_HEIGHT}
            // The default track is tint at 15%, which over this screen's near-black
            // background is within a shade of the page — so on the first card, when
            // the fill is still zero-width, the bar was invisible and the session
            // opened with a header that looked empty. A mixed track is a real
            // channel the fill visibly travels along, in both themes.
            backgroundColor={mixColors(colors.elevation2, colors.tint, TRACK_TINT)}
          />
        </View>
      </View>
      {onClose && (
        <Pressable
          accessibilityLabel={STRINGS.REVIEW_CLOSE_A11Y}
          accessibilityRole="button"
          style={({ pressed }) => [STATIC_STYLES.close, pressed && STATIC_STYLES.closePressed]}
          onPress={handleClose}
        >
          <Icon
            color={colors.secondaryText}
            // The app's one close mark: the same glyph and size as CloseButton
            // (HeaderIconButton 'medium'), so Review's X matches every other screen.
            // XLARGE (28) here made it the loudest thing in the header.
            name="close"
            size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
          />
        </Pressable>
      )}
    </View>
  );
};

ReviewHeader.displayName = 'ReviewHeader';
