import { Image } from 'expo-image';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/primitives/ThemedText';
import { Spinner } from '@/components/ui/Spinner';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useIsDarkMode } from '@/hooks/theme/useThemeDetection';
import { useButtonPress } from '@/hooks/ui/useButtonPress';

/**
 * Google's own button colours, not the theme's. Their branding rules allow these
 * two pairs, and app verification checks them:
 * https://developers.google.com/identity/branding-guidelines
 */
const LIGHT = { fill: '#FFFFFF', stroke: '#747775', ink: '#1F1F1F' };
const DARK = { fill: '#131314', stroke: '#8E918F', ink: '#E3E3E3' };

/** The "G" as Google supplies it. Its size and colours must not change. */
const LOGO_SIZE = 20;
const LOGO = require('@/assets/images/google-g.png') as number;

interface GoogleSignInButtonProps {
  disabled: boolean;
  loading: boolean;
  onPress: () => void;
}

/** "Sign in with Google", the height and corners of the Apple button above it. */
export function GoogleSignInButton({ disabled, loading, onPress }: GoogleSignInButtonProps) {
  const palette = useIsDarkMode() ? DARK : LIGHT;
  const { handlePress, handlePressIn, handlePressOut, animatedStyle } = useButtonPress({
    onPress,
    disabled,
    hapticType: 'selection',
  });

  return (
    <Pressable
      accessibilityLabel={STRINGS.SIGN_IN_WITH_GOOGLE}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled }}
      disabled={disabled}
      style={({ pressed }) => (pressed ? LAYOUT.COMMON_STYLES.PRESSED : undefined)}
      testID="google-sign-in-button"
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View
        style={[
          styles.button,
          { backgroundColor: palette.fill, borderColor: palette.stroke },
          disabled && !loading && LAYOUT.COMMON_STYLES.DISABLED,
          animatedStyle,
        ]}
      >
        {/* While it works, the content keeps its room under a centred spinner. */}
        <View style={[styles.content, loading && styles.hidden]}>
          <Image source={LOGO} style={styles.logo} />
          <ThemedText
            skipDefaultColor
            type="bodyBold"
            style={[styles.label, { color: palette.ink }]}
          >
            {STRINGS.SIGN_IN_WITH_GOOGLE}
          </ThemedText>
        </View>
        {loading && (
          <View style={styles.spinner}>
            <Spinner
              accessibilityLabel={null}
              color={palette.ink}
              size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM}
            />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.CONTROL,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET.LARGE,
    // Google's padding for each platform, here and between the logo and the text.
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 12,
    paddingVertical: LAYOUT.SPACING.SMALL,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Platform.OS === 'ios' ? 12 : 10,
  },
  hidden: { opacity: 0 },
  label: { flexShrink: 1 },
  logo: { height: LOGO_SIZE, width: LOGO_SIZE },
  spinner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
