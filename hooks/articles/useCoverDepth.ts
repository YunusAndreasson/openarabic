import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { loadImage, type SkImage } from 'react-native-skia';

import { useSkiaGpuAvailable } from '@/hooks/theme/useSkiaGpuAvailable';
import { coverDepthUrl } from '@/utils/readerCover';

export interface CoverDepth {
  photo: SkImage;
  /** Nearer is lighter. */
  depth: SkImage;
}

/** A picture expo-image has on disk already, so it is not downloaded again. */
async function loadFromDisk(url: string): Promise<SkImage | null> {
  const path = await Image.getCachePathAsync(url);
  return path ? loadImage(path.startsWith('file:') ? path : `file://${path}`) : null;
}

async function loadCoverDepth(coverUrl: string, depthUrl: string): Promise<CoverDepth | null> {
  if (!(await Image.prefetch(depthUrl, 'disk'))) return null;
  const [photo, depth] = await Promise.all([loadFromDisk(coverUrl), loadFromDisk(depthUrl)]);
  if (photo && depth) return { photo, depth };
  photo?.dispose();
  depth?.dispose();
  return null;
}

/**
 * A cover and its depth map, ready to draw. Null while they load, and for good
 * where there is no map, no network or no GPU: the photograph then stays flat.
 */
export function useCoverDepth(coverUrl: string, enabled: boolean): CoverDepth | null {
  const canDraw = useSkiaGpuAvailable();
  const [loaded, setLoaded] = useState<(CoverDepth & { coverUrl: string }) | null>(null);
  const wanted = enabled && canDraw && loaded?.coverUrl !== coverUrl;

  useEffect(() => {
    const depthUrl = coverDepthUrl(coverUrl);
    if (!wanted || !depthUrl) return;
    let left = false;
    void loadCoverDepth(coverUrl, depthUrl)
      .then(cover => {
        if (!left) {
          setLoaded(cover && { coverUrl, ...cover });
        } else {
          cover?.photo.dispose();
          cover?.depth.dispose();
        }
      })
      // The flat photograph is on screen either way.
      .catch(() => undefined);
    return () => {
      left = true;
    };
  }, [coverUrl, wanted]);

  useEffect(
    () => () => {
      loaded?.photo.dispose();
      loaded?.depth.dispose();
    },
    [loaded],
  );

  return loaded?.coverUrl === coverUrl ? loaded : null;
}
