import { Icon } from '@/components/ui/Icon';
import { useEffect, useEffectEvent } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/primitives/ThemedText';
import { DEFAULT_TOAST_DURATION, TIMING_CONFIG } from '@/constants/animation';
import { FONTS } from '@/constants/fonts';
import { getElevation } from '@/constants/elevation';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { ToastType } from '@/types/enums';

interface ToastProps {
  visible: boolean;
  message: string;
  duration?: number;
  onClose: () => void;
  type?: ToastType;
  position?: 'top' | 'bottom';
  bottomOffset?: number;
}

const DEFAULT_DURATION = DEFAULT_TOAST_DURATION;
const MAX_TOAST_WIDTH_RATIO = 0.9;
const TOAST_ANIMATION_DURATION = TIMING_CONFIG.SLOW.duration; // 300ms — deliberate enough to notice
const ICON_SIZE = LAYOUT.BUTTON.ICON_SIZE.MEDIUM; // 20

/**
 * Toast type configuration — icon + color key in one place.
 *
 * The status colour marks the icon and nothing else. Every toast sits on the
 * same elevated surface in body ink; a status toast used to fill itself with
 * its status colour and set `white` on it, which measured 2.1–3.6:1 in the dark
 * theme (white on a light status hue) and 2.9–4.1:1 in sepia — an error that
 * could not be read.
 */
const TOAST_CONFIG = {
  success: { icon: 'checkmark-circle' as const, colorKey: 'success' as const },
  error: { icon: 'alert-circle' as const, colorKey: 'error' as const },
  important: { icon: 'warning' as const, colorKey: 'warning' as const },
  info: { icon: 'information-circle' as const, colorKey: null },
} as const;

const styles = StyleSheet.create({
  icon: {
    marginRight: LAYOUT.SPACING.SMALL,
  },
  toast: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: LAYOUT.BORDER_RADIUS.PILL,
    flexDirection: 'row',
    minWidth: LAYOUT.BUTTON.HEIGHT.LARGE * 3 - LAYOUT.SPACING.SMALL, // ~140px
    overflow: 'hidden',
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    paddingVertical: LAYOUT.SPACING.SMALL + LAYOUT.SPACING.TINY, // 12px — compact pill
  },
  toastContainer: {
    alignItems: 'center',
    paddingHorizontal: LAYOUT.SPACING.MEDIUM,
    position: 'absolute',
    width: '100%',
    zIndex: LAYOUT.Z_INDEX.POPUP,
  },
  toastText: {
    flexShrink: 1,
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SMALL, // 13px — lightweight toast text
    fontFamily: FONTS.ENGLISH,
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.NORMAL,
  },
});

export function Toast({
  visible,
  message,
  duration = DEFAULT_DURATION,
  onClose,
  type = ToastType.INFO,
  position = 'top',
  bottomOffset = 0,
}: ToastProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, fontScale } = useWindowDimensions();

  const closeToast = useEffectEvent(onClose);

  // A toast is visual only — it takes no focus and disappears on its own — so
  // screen-reader users never heard a confirmation or an error. Announce it as
  // it appears (a no-op when no screen reader is running).
  useEffect(() => {
    if (visible && message) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [visible, message]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const scheduleClose = (timeout: number) => {
      if (!cancelled) timer = setTimeout(() => closeToast(), Math.max(duration, timeout));
    };
    if (Platform.OS === 'android') {
      // Android's "Time to take action" preference also covers transient text.
      void AccessibilityInfo.getRecommendedTimeoutMillis(duration).then(scheduleClose, () =>
        scheduleClose(duration),
      );
    } else {
      scheduleClose(duration);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, duration, message, type]);

  const config = TOAST_CONFIG[type];
  const iconColor = config.colorKey ? colors[config.colorKey] : colors.text;

  const maxToastWidth = windowWidth * MAX_TOAST_WIDTH_RATIO;

  // Position: sit close to the nav bar / bottom edge
  const containerStyle = {
    ...styles.toastContainer,
    ...(position === 'bottom'
      ? { bottom: insets.bottom + bottomOffset + LAYOUT.SPACING.LARGE }
      : { top: insets.top + LAYOUT.SPACING.SMALL }),
  };

  if (!visible) return null;

  const enterAnimation =
    position === 'bottom'
      ? FadeInUp.duration(TOAST_ANIMATION_DURATION)
      : FadeInDown.duration(TOAST_ANIMATION_DURATION);
  const exitAnimation =
    position === 'bottom'
      ? FadeOutDown.duration(TOAST_ANIMATION_DURATION)
      : FadeOutUp.duration(TOAST_ANIMATION_DURATION);

  return (
    <Animated.View
      pointerEvents="none"
      entering={enterAnimation}
      exiting={exitAnimation}
      style={containerStyle}
    >
      <View
        style={[
          styles.toast,
          getElevation(colors, 'MODAL'),
          {
            maxWidth: maxToastWidth,
            // Elevated so the toast never blends into the screen behind it.
            backgroundColor: colors.elevation2,
            borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
            borderColor: colors.toastBorder,
          },
        ]}
      >
        <Icon name={config.icon} size={ICON_SIZE} color={iconColor} style={styles.icon} />
        <ThemedText
          colorName="text"
          ellipsizeMode="tail"
          numberOfLines={fontScale > 1 ? undefined : 2}
          style={styles.toastText}
        >
          {message}
        </ThemedText>
      </View>
    </Animated.View>
  );
}
