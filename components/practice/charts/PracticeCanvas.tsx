import { useEffect, useEffectEvent, useState, type ComponentProps, type JSX } from 'react';
import {
  Image,
  PixelRatio,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { DerivedValue } from 'react-native-reanimated';
import { Canvas, Group } from 'react-native-skia';

import { bakeRasterSprite } from '@/components/common/charts/rasterSprite';

interface PracticeCanvasProps extends Pick<ComponentProps<typeof Canvas>, 'children'> {
  style: StyleProp<Pick<ViewStyle, 'width' | 'height' | 'transform'>>;
  revision: string;
  settleAfter: number;
  isSettled: DerivedValue<boolean>;
}

interface Snapshot {
  revision: string;
  uri: string;
}

/**
 * Android detaches a native tab's TextureViews before the outgoing frame and
 * recreates them after the incoming one. Keep the settled chart in a regular
 * Image so it travels with its labels. A change to the plot immediately hands
 * drawing back to Skia, including the morph from the previous data.
 */
export function PracticeCanvas({
  revision,
  settleAfter,
  isSettled,
  style,
  children,
}: PracticeCanvasProps): JSX.Element {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loaded, setLoaded] = useState<Snapshot | null>(null);
  const current = snapshot?.revision === revision ? snapshot : null;
  const ready = current !== null && loaded === current;

  // A tab can be mounted before it has a native drawing surface. Render
  // the same settled scene on the CPU so even that tab has a first frame.
  const renderSnapshot = useEffectEvent(async () => {
    if (!isSettled.get()) return null;
    const { width, height } = StyleSheet.flatten(style) ?? {};
    if (typeof width !== 'number' || typeof height !== 'number') return null;
    const scale = PixelRatio.get();
    const image = await bakeRasterSprite(<Group transform={[{ scale }]}>{children}</Group>, {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    });
    if (!image) return null;
    try {
      return await image.encodeToBase64();
    } finally {
      image.dispose();
    }
  });

  useEffect(() => {
    if (Platform.OS !== 'android' || current) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const capture = async () => {
      attempts += 1;
      const png = await renderSnapshot().catch(() => null);
      if (!active) return;
      if (png) {
        setSnapshot({ revision, uri: `data:image/png;base64,${png}` });
      } else if (attempts < 3) {
        // The UI thread can start the animation late during a cold launch.
        timer = setTimeout(() => void capture(), settleAfter);
      }
    };
    timer = setTimeout(() => void capture(), settleAfter);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [current, revision, settleAfter]);

  return (
    <View pointerEvents="none">
      <Canvas style={ready ? [style, styles.hidden] : style}>{children}</Canvas>
      {current && (
        <Image
          key={revision}
          accessible={false}
          source={{ uri: current.uri }}
          fadeDuration={0}
          style={[style, styles.snapshot]}
          onLoad={() => setLoaded(current)}
          onError={() => setLoaded(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  snapshot: { position: 'absolute', top: 0, start: 0 },
});
