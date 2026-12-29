import { Image } from 'expo-image';
import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import type { EnhancedImageProps } from '@/types/ui/image.types';

import { PictureGate } from './PictureGate';

/**
 * High-performance image component optimized for loading and caching.
 * Uses Expo Image with memory-disk caching and downscaling by default.
 */
export function EnhancedImage({
  source,
  style,
  contentFit = 'cover',
  transition = 200,
  recyclingKey,
  priority = 'normal',
  blurRadius,
  placeholderColor,
  onDisplay,
}: EnhancedImageProps) {
  const colors = useColors();
  const mayLoad = useContext(PictureGate);

  return (
    <View
      style={[styles.container, { backgroundColor: placeholderColor ?? colors.elevation2 }, style]}
    >
      <Image
        accessibilityIgnoresInvertColors
        allowDownscaling
        blurRadius={blurRadius}
        cachePolicy="memory-disk"
        contentFit={contentFit}
        contentPosition="center"
        priority={priority}
        onDisplay={onDisplay}
        recyclingKey={recyclingKey}
        source={mayLoad ? source : null}
        style={styles.image}
        // An image already in either cache appears at once instead of fading
        // in again on every remount — FlashList recycling, tab switches.
        transition={{ duration: transition, skipOnCacheHit: 'all' }}
      />
    </View>
  );
}

EnhancedImage.displayName = 'EnhancedImage';

const styles = StyleSheet.create({
  container: {
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
    overflow: 'hidden',
  },
  image: {
    height: '100%',
    width: '100%',
  },
});
