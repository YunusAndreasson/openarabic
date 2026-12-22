import { Platform } from 'react-native';

/**
 * Android 14 scales text along a curve: at the largest setting 12sp doubles while
 * 30sp grows by a quarter. A line height is in sp too, and always larger than its
 * type, so it grows by less. At 200% a 24/38 Arabic line came out 36/45 and
 * Android cut the marks at both ends.
 *
 * These are the platform's own tables (`FontScaleConverterFactory`), and the
 * platform interpolates between them for the settings in between.
 */
const SIZES = [8, 10, 12, 14, 18, 20, 24, 30, 100] as const;
const CURVES: readonly (readonly [scale: number, sizes: readonly number[]])[] = [
  [1, SIZES],
  [1.15, [9.2, 11.5, 13.8, 16.4, 19.8, 21.8, 25.2, 30, 100]],
  [1.3, [10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100]],
  [1.5, [12, 15, 18, 22, 24, 26, 28, 30, 100]],
  [1.8, [14.4, 18, 21.6, 24.4, 27.6, 30.8, 32.8, 34.8, 100]],
  [2, [16, 20, 24, 26, 30, 34, 36, 38, 100]],
];
const FIRST_CURVED_ANDROID = 34;

/** `value` moved from its place among `from` to the same place among `to`. */
function interpolate(value: number, from: readonly number[], to: readonly number[]): number {
  const upper = from.findIndex(stop => value <= stop);
  if (upper === 0) return (value * (to[0] ?? 1)) / (from[0] ?? 1);
  // Past the last stop the platform keeps the last stop's ratio, which is 1.
  if (upper === -1) return value;
  const [x0 = 0, x1 = 1] = [from[upper - 1], from[upper]];
  const [y0 = 0, y1 = 1] = [to[upper - 1], to[upper]];
  return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
}

function curveFor(fontScale: number): readonly number[] | null {
  const next = CURVES.findIndex(([scale]) => fontScale <= scale);
  const upper = CURVES[next];
  const lower = CURVES[next - 1];
  if (!upper || !lower) return null;
  const share = (fontScale - lower[0]) / (upper[0] - lower[0]);
  return upper[1].map((size, index) => {
    const from = lower[1][index] ?? size;
    return from + (size - from) * share;
  });
}

/**
 * The line height to ask for so that, once Android has scaled both, the line
 * keeps the proportion to its type that it was designed with.
 */
export function androidLineHeight(
  fontSize: number,
  lineHeight: number,
  fontScale: number,
  maxFontSizeMultiplier = Infinity,
): number {
  if (Platform.OS !== 'android' || Platform.Version < FIRST_CURVED_ANDROID) return lineHeight;
  const curve = curveFor(fontScale);
  if (!curve) return lineHeight;
  const drawnSize = Math.min(interpolate(fontSize, SIZES, curve), fontSize * maxFontSizeMultiplier);
  const wanted = (lineHeight / fontSize) * drawnSize;
  return Math.max(interpolate(wanted, curve, SIZES), wanted / maxFontSizeMultiplier);
}
