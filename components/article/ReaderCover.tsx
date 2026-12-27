import { useState, type JSX } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { EnhancedImage } from '@/components/ui';
import { TIMING_CONFIG } from '@/constants/animation';
import { COVER_ASPECT, LAYOUT } from '@/constants/layout';
import type { CoverArrival } from '@/hooks/articles/useCoverArrival';
import { useCoverDepth } from '@/hooks/articles/useCoverDepth';
import type { ThemeColors } from '@/types/ui/theme.types';
import { withOpacity } from '@/utils/colorUtils';
import type { ReaderCoverLayout } from '@/utils/readerCover';
import { generateStorageUrl } from '@/utils/storageUtils';

import { CoverDepthCanvas } from './CoverDepthCanvas';
import { CoverTilt } from './CoverTilt';

/** How much taller than the photograph its stretched copy above it is drawn. */
const SKY_STRETCH = 14;
const SKY_BLUR = 60;
/** Pulled down, the photograph grows by up to this much as it comes along. */
const PULL_GROWTH = 0.12;

const RESTING_PHOTO = { borderRadius: 0, transform: [] };

interface ReaderCoverProps {
  imageUrl: string;
  colors: ThemeColors;
  layout: ReaderCoverLayout;
  /** Live scroll offset of the text. */
  scrollY: SharedValue<number>;
  coverArrival: CoverArrival;
  /**
   * The text is on the screen. The moving picture comes after it: they are drawn by
   * the same GPU, one after the other, and the Arabic stood blank while the picture
   * started up.
   */
  isTextShown: boolean;
}

/**
 * The photograph a text opens on.
 *
 * Nothing lies over it and nothing is cut from it: it starts below the buttons,
 * and the strip behind them is the photograph's own top edge, drawn out and
 * blurred until it is only light, fading into the page. The photograph stays put
 * at full strength while the page, an opaque sheet, slides over it. What moves
 * meanwhile is the distance inside the picture (`CoverDepthCanvas`).
 */
export function ReaderCover({
  imageUrl,
  colors,
  layout,
  scrollY,
  coverArrival: { from, arrival, pageOpacity, hasArrived, onPhotoShown },
  isTextShown,
}: ReaderCoverProps): JSX.Element {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const source = generateStorageUrl('images', imageUrl);
  const { width, height, top, bottom } = layout;

  // Under the page, as when a half-read text opens where it was left, the
  // photograph is out of sight and nothing about it needs to move.
  const [isCovered, setIsCovered] = useState(false);
  useAnimatedReaction(
    () => scrollY.get() >= height,
    (covered, previous) => {
      if (covered !== (previous ?? false)) scheduleOnRN(setIsCovered, covered);
    },
  );

  // Android has the picture decoded at the card's own size, and needs a moment for
  // the larger one, which then takes its place on the way. iOS keeps it at full
  // size, and draws either as soon as the other.
  const cardPicture =
    Platform.OS === 'android' && from && Math.round(from.width) !== width ? from : null;
  // Clear on the way in: the card's own photograph is right behind this one. Then a
  // grey frame, behind both pictures: on the larger one it hid the smaller until the
  // larger was there.
  const frame = { height, backgroundColor: hasArrived ? colors.elevation2 : 'transparent' };

  const [shownSource, setShownSource] = useState<string | null>(null);
  const cover = useCoverDepth(
    source,
    isTextShown && shownSource === source && !isCovered && !reducedMotion,
  );
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);

  // Only iOS pulls past the top. The photograph then comes down with the page.
  const pulledStyle = useAnimatedStyle(() => {
    const pulled = Math.max(0, -scrollY.get());
    const scale = reducedMotion ? 1 : 1 + PULL_GROWTH * (pulled / (pulled + height));
    return { transform: [{ translateY: pulled }, { scale }] };
  });

  // On its way in, the photograph is a picture of its own, anywhere on the screen.
  const flight = useDerivedValue(() => {
    const left = from ? 1 - arrival.get() : 0;
    if (!from || left === 0) return RESTING_PHOTO;
    const scale = interpolate(left, [0, 1], [1, from.width / width]);
    return {
      borderRadius: (left * from.radius) / scale,
      transform: [
        { translateX: left * (from.x - (windowWidth - width) / 2) },
        { translateY: left * (from.y - top) },
        { scale },
      ],
    };
  });
  const photoStyle = useAnimatedStyle(() =>
    from ? flight.get() : { ...flight.get(), opacity: pageOpacity.get() },
  );
  // The light is blurred on the spot, and comes up when it is ready. It stands on
  // the photograph's top edge all the way: waiting in its place, it was a band at
  // the top of the screen with a gap under it until the photograph came.
  const skyShown = useSharedValue(0);
  const skyStyle = useAnimatedStyle(() => ({
    opacity: arrival.get() * skyShown.get(),
    transform: flight.get().transform,
  }));

  // Below the photograph, or out of its way until it has arrived. The colour behind
  // it is the same, so it is only needed, and only seen, once that is solid.
  const pageStyle = useAnimatedStyle(() => ({
    opacity: pageOpacity.get() < 1 ? 0 : 1,
    transform: [
      {
        translateY:
          Math.max(0, bottom - scrollY.get()) + (1 - arrival.get()) * (windowHeight - bottom),
      },
    ],
  }));

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.cover, { width, height: bottom }, pulledStyle]}>
        {/* The picture stands inside a wide window, with the plain page around it. */}
        <Animated.View
          style={[styles.sky, { height: top }, width < windowWidth && styles.noSky, skyStyle]}
        >
          <View style={[styles.stretchedSky, { height: height * SKY_STRETCH }]}>
            <EnhancedImage
              blurRadius={SKY_BLUR}
              contentFit="fill"
              placeholderColor="transparent"
              source={source}
              style={styles.picture}
              onDisplay={() => skyShown.set(withTiming(1, TIMING_CONFIG.SLOW))}
            />
          </View>
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `linear-gradient(to bottom, ${colors.background}, ${withOpacity(colors.background, 0)})`,
              },
            ]}
          />
        </Animated.View>
        <Animated.View style={[styles.photo, frame, photoStyle]}>
          {cardPicture && (
            <View
              style={[
                styles.cardPicture,
                {
                  width: cardPicture.width,
                  height: cardPicture.width / COVER_ASPECT,
                  transform: [{ scale: width / cardPicture.width }],
                },
              ]}
            >
              <EnhancedImage
                placeholderColor="transparent"
                priority="high"
                source={source}
                style={styles.picture}
                onDisplay={onPhotoShown}
              />
            </View>
          )}
          <EnhancedImage
            priority="high"
            source={source}
            placeholderColor="transparent"
            style={styles.picture}
            onDisplay={() => {
              setShownSource(source);
              onPhotoShown();
            }}
          />
          {cover && hasArrived && (
            <CoverDepthCanvas
              key={source}
              cover={cover}
              width={width}
              height={height}
              scrollY={scrollY}
              tiltX={tiltX}
              tiltY={tiltY}
            />
          )}
        </Animated.View>
      </Animated.View>
      {cover && !isCovered && <CoverTilt tiltX={tiltX} tiltY={tiltY} />}
      <Animated.View
        style={[
          styles.page,
          { height: windowHeight, backgroundColor: colors.background },
          pageStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    alignSelf: 'center',
    position: 'absolute',
    top: 0,
    transformOrigin: 'bottom',
  },
  // From the same corner as the photograph under it.
  sky: { overflow: 'hidden', transformOrigin: 'bottom left' },
  noSky: { display: 'none' },
  photo: { overflow: 'hidden', transformOrigin: 'top left' },
  // Upside down, so its bottom edge is the photograph's top row.
  stretchedSky: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    transform: [{ scaleY: -1 }],
  },
  cardPicture: { left: 0, position: 'absolute', top: 0, transformOrigin: 'top left' },
  picture: {
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
    height: '100%',
    width: '100%',
  },
  page: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
