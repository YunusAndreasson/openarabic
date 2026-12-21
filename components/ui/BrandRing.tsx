import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

import { useColors } from '@/hooks/theme/useColors';
import { useIsDarkMode } from '@/hooks/theme/useThemeDetection';

/**
 * The Open Arabic ring. The file carries the brand green, which belongs to the
 * paper themes; at night the ring takes the tint, as the page around it does.
 */
export function BrandRing({ style }: { style?: StyleProp<ImageStyle> }) {
  const colors = useColors();
  const isDark = useIsDarkMode();

  return (
    <Image
      source={require('@/assets/images/oaLogo.png') as number}
      style={style}
      contentFit="contain"
      tintColor={isDark ? colors.tint : undefined}
    />
  );
}
