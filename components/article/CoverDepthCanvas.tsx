import { useEffect, type JSX } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Canvas, Fill, ImageShader, Shader, Skia } from 'react-native-skia';

import { TIMING_CONFIG } from '@/constants/animation';
import type { CoverDepth } from '@/hooks/articles/useCoverDepth';

/**
 * One photograph and its depth map, seen by someone who moves.
 *
 * Every point of the drawing looks along its own line of sight, from the nearest
 * plane back, until it meets the picture. Movement dies out towards the frame, so
 * the picture's edges stay where they are and nothing has to be cropped to hide
 * them.
 */
const PARALLAX = Skia.RuntimeEffect.Make(`
uniform shader photo;
uniform shader depth;      // 1 is nearest, 0 farthest
uniform float2 size;
uniform float2 offset;     // where the viewer has moved, -1 to 1
uniform float dolly;       // the viewer stepping in, 0 to 1

const int STEPS = 10;
const float AMPLITUDE = 0.04;  // the nearest things against the farthest, as a share of the width
const float FOCUS = 0.35;      // the depth that stays still
const float RIM = 0.18;        // the outer share of the picture where movement fades out
const float DOLLY = 2.4;

half4 main(float2 xy) {
  float2 near = min(xy, size - xy) / size;
  float2 hold = smoothstep(float2(0.0), float2(RIM), near);
  float2 travel = AMPLITUDE * (offset * size.x + (xy - 0.5 * size) * dolly * DOLLY) * hold;

  float2 at = xy - travel * (1.0 - FOCUS);
  float2 stride = travel / float(STEPS);
  float plane = 1.0;
  float gap = 1.0 - depth.eval(at).r;
  for (int i = 0; i < STEPS; i++) {
    float2 next = at + stride;
    float nextPlane = plane - 1.0 / float(STEPS);
    float nextGap = nextPlane - depth.eval(next).r;
    if (nextGap <= 0.0) {
      at = mix(at, next, gap / max(gap - nextGap, 0.0001));
      break;
    }
    at = next;
    plane = nextPlane;
    gap = nextGap;
  }
  return photo.eval(clamp(at, float2(0.5), size - 0.5));
}
`);

/** Up and down uncovers what stands behind a horizon, so it gets a third of the way. */
const VERTICAL_REACH = 0.35;
const DOLLY_REACH = 0.5;
/** The page has covered this share of the picture when the walk past it is over. */
const WALK_LENGTH = 0.75;
/** How far the page is pulled down for the full step in. */
const PULL_DISTANCE = 140;

/**
 * Once, as the text opens: the viewer leans to one side and comes to rest. Only
 * when the drawing is fully up. Moving while it came up over the flat photograph,
 * it showed two of everything near.
 */
const LEAN = 0.6;
const LEAN_OUT_MS = 380;
const LEAN_BACK_MS = 900;

interface CoverDepthCanvasProps {
  cover: CoverDepth;
  width: number;
  height: number;
  scrollY: SharedValue<number>;
  /** How the phone is held, -1 to 1 each way. */
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
}

/** Drawn over the same photograph, flat, and identical to it while nothing moves. */
export function CoverDepthCanvas({
  cover: { photo, depth },
  width,
  height,
  scrollY,
  tiltX,
  tiltY,
}: CoverDepthCanvasProps): JSX.Element | null {
  const opacity = useSharedValue(0);
  const lean = useSharedValue(0);

  useEffect(() => {
    opacity.set(withTiming(1, TIMING_CONFIG.MEDIUM));
    lean.set(
      withDelay(
        TIMING_CONFIG.MEDIUM.duration,
        withSequence(
          withTiming(1, { duration: LEAN_OUT_MS, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: LEAN_BACK_MS, easing: Easing.inOut(Easing.cubic) }),
        ),
      ),
    );
  }, [lean, opacity]);

  const uniforms = useDerivedValue(() => {
    const y = scrollY.get();
    // The page rising over the picture walks the viewer past it, and closer.
    const walked = interpolate(y, [0, height * WALK_LENGTH], [0, 1], Extrapolation.CLAMP);
    const pulled = interpolate(y, [-PULL_DISTANCE, 0], [1, 0], Extrapolation.CLAMP);
    // The page takes over from the lean as soon as it moves.
    const leaning = lean.get() * LEAN * (1 - walked);
    const x = walked - leaning + tiltX.get();
    const rise = tiltY.get() - walked;
    return {
      size: [width, height],
      offset: [Math.min(1, Math.max(-1, x)), Math.min(1, Math.max(-1, rise)) * VERTICAL_REACH],
      dolly: Math.min(1, pulled + walked + leaning) * DOLLY_REACH,
    };
  });

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  // The whole photograph over the frame, as `contentFit="cover"` lays it: two of
  // the covers are a little wider than the rest. The map covers the same ground.
  const drawnWidth = Math.max(width, (height * photo.width()) / photo.height());
  const rect = { x: (width - drawnWidth) / 2, y: 0, width: drawnWidth, height };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={PARALLAX} uniforms={uniforms}>
            <ImageShader image={photo} fit="fill" rect={rect} />
            <ImageShader image={depth} fit="fill" rect={rect} />
          </Shader>
        </Fill>
      </Canvas>
    </Animated.View>
  );
}
