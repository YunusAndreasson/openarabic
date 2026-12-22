import { useEffect, useEffectEvent, useState, type ComponentProps, type JSX } from 'react';
import { Image, PixelRatio, Platform } from 'react-native';
import { Canvas, Group } from 'react-native-skia';

import { bakeRasterSprite } from '@/components/common/charts/rasterSprite';
import { TIMING_CONFIG } from '@/constants/animation';

interface StillCanvasProps extends Pick<ComponentProps<typeof Canvas>, 'children'> {
  width: number;
  height: number;
  /** Changes whenever the drawing does. The size is part of it already. */
  revision: string;
}

/**
 * A drawing that never moves. Android shows it as a regular image, drawn on the
 * CPU: a canvas there owns a GPU surface that is presented once and then left
 * alone, so a first frame that comes out blank or as noise stays that way. iOS
 * keeps the canvas, and so does Android if the image cannot be made.
 */
export function StillCanvas({ width, height, revision, children }: StillCanvasProps): JSX.Element {
  const key = `${width}x${height}:${revision}`;
  const [baked, setBaked] = useState<{ key: string; uri: string | null } | null>(null);
  const current = baked?.key === key ? baked : null;

  const bake = useEffectEvent(async () => {
    const scale = PixelRatio.get();
    const image = await bakeRasterSprite(<Group transform={[{ scale }]}>{children}</Group>, {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    });
    if (!image) return null;
    try {
      return `data:image/png;base64,${await image.encodeToBase64()}`;
    } finally {
      image.dispose();
    }
  });

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    const run = async () => {
      const uri = await bake().catch(() => null);
      if (active) setBaked({ key, uri });
    };
    void run();
    return () => {
      active = false;
    };
  }, [key]);

  if (Platform.OS === 'android' && current?.uri !== null) {
    return (
      <Image
        key={key}
        testID="still-image"
        accessible={false}
        source={current ? { uri: current.uri } : undefined}
        fadeDuration={TIMING_CONFIG.FAST.duration}
        style={{ width, height }}
        onError={() => setBaked({ key, uri: null })}
      />
    );
  }
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      {children}
    </Canvas>
  );
}
