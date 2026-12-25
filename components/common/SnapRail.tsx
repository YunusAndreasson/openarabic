import { Children, createContext, memo, useContext, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PictureGate } from '@/components/ui/PictureGate';
import { LAYOUT } from '@/constants/layout';

/**
 * Gap between cards, and the other half of every rail's snap interval.
 *
 * Not exported: it used to be three constants named `CARD_SPACING`, one per
 * rail, and the point of moving it here is that no caller needs to know it.
 */
const RAIL_ITEM_SPACING = LAYOUT.SPACING.MEDIUM;

/** Where one card sits on a rail that reports its scroll. */
export interface RailSlot {
  /** The rail's live scroll offset. */
  offset: SharedValue<number>;
  /** The offset at which this card is the resting one. */
  start: number;
  /** One card and the gap after it. */
  interval: number;
}

const RailSlotContext = createContext<RailSlot | null>(null);

/** This card's place on its rail, or null when the rail does not report one. */
export const useRailSlot = () => useContext(RailSlotContext);

interface SnapRailProps {
  /**
   * Width of one slot. Also half the snap interval, which is why it is a prop
   * rather than a style on the caller's wrapper: the two have to agree or the
   * rail snaps to the wrong place, and they used to be two constants a copy
   * apart.
   */
  itemWidth: number;
  /** Kept at the rail's offset on the UI thread, for cards that move with it. */
  scrollOffset?: SharedValue<number>;
  /** The rail is nowhere near the screen: its pictures wait. */
  picturesHeld?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}

/**
 * The app's one horizontal snap rail.
 *
 * Explore carries three of these — featured articles, the discovery rails, and
 * the hardest words — and until this existed they were three copies of the same
 * eight lines. Two of them said so in a comment: "matches how `ArticleRail`
 * snaps, so the two rails on Explore behave identically". A comment asking two
 * copies to stay in step is the argument for one component, so here it is.
 *
 * **Full-bleed by construction.** The horizontal inset lives on
 * `contentContainerStyle`, never on the container, so the first card rests on
 * the standard screen padding — flush with the `SectionLabel` above it — while
 * the rest scroll under both screen edges. Explore's own scroll view is
 * deliberately unpadded to allow exactly this; padding the container instead
 * clips the sides of each rail.
 *
 * **`flexGrow: 0, flexShrink: 0` is load-bearing.** A ScrollView carries RN's
 * `baseHorizontal` (`flexGrow: 1, flexShrink: 1`), and a rail that is a direct
 * child of its section rather than wrapped in a flex-inert View absorbs it: it
 * stretches past a fixed card height wherever there is spare vertical room and
 * is squeezed below it — clipping the cards — wherever there is not. Harmless
 * for rails whose cards size themselves, so it is applied to all of them rather
 * than left as a trap for the next one.
 *
 * The slot wrapper is supplied here too. Callers hand over bare cards and the
 * rail gives each one an equal-width slot; a horizontal content container
 * stretches its children to the tallest, so cards that fill their slot come out
 * the same height without anyone measuring anything.
 *
 * **Pictures load when they are about to be seen.** The cards on screen and the
 * next one load at once, the rest as the rail first moves. Explore used to fetch
 * every cover on it at launch, some fifty, to show five.
 */
const SnapRailComponent = ({
  itemWidth,
  scrollOffset,
  picturesHeld = false,
  onLayout,
  children,
}: SnapRailProps) => {
  const { width } = useWindowDimensions();
  const [hasMoved, setHasMoved] = useState(false);
  const movedOnUI = useSharedValue(false);
  const slotStyle = { width: itemWidth };
  const interval = itemWidth + RAIL_ITEM_SPACING;
  const firstPictures = Math.ceil(width / interval) + 1;
  const handleScroll = useAnimatedScrollHandler(event => {
    scrollOffset?.set(event.contentOffset.x);
    if (!movedOnUI.get() && event.contentOffset.x !== 0) {
      movedOnUI.set(true);
      scheduleOnRN(setHasMoved, true);
    }
  });

  return (
    <Animated.ScrollView
      horizontal
      contentContainerStyle={styles.content}
      decelerationRate="fast"
      showsHorizontalScrollIndicator={false}
      // Cards are uniform width, so one interval says what a per-render offsets
      // array said.
      snapToAlignment="start"
      snapToInterval={interval}
      onLayout={onLayout}
      onScroll={handleScroll}
      style={styles.rail}
    >
      {/* `Children.map` keeps each child's key, so callers key their cards as
          they always did and recycling stays anchored. */}
      {Children.map(children, (child, index) =>
        child === null || child === undefined ? null : (
          <View style={slotStyle}>
            <PictureGate value={!picturesHeld && (hasMoved || index < firstPictures)}>
              {scrollOffset ? (
                <RailSlotContext
                  value={{ offset: scrollOffset, start: index * interval, interval }}
                >
                  {child}
                </RailSlotContext>
              ) : (
                child
              )}
            </PictureGate>
          </View>
        ),
      )}
    </Animated.ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: RAIL_ITEM_SPACING,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    // Leave room inside the scroll viewport for card shadows.
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
  rail: {
    marginVertical: -LAYOUT.SPACING.SMALL,
    flexGrow: 0,
    flexShrink: 0,
  },
});

export const SnapRail = memo(SnapRailComponent);
SnapRail.displayName = 'SnapRail';
