import { Stack } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { HeaderTextButton } from '@/components/ui/HeaderTextButton';
import type { IconName } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { TransparentHeaderButton } from '@/components/ui/TransparentHeaderButton';
import { FONTS } from '@/constants/fonts';
import { ICON_SYMBOLS } from '@/constants/icons';
import { IOS_HEADER_CONTAINER } from '@/constants/iconButton';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { usePressLock } from '@/hooks/ui/usePressLock';
import { selectionFeedback } from '@/utils/haptics';

interface HeaderPrimaryActionProps {
  /** One or two words. */
  title: string;
  onPress: () => void;
  /** Swap the button for a spinner while the action is starting up. */
  loading?: boolean;
  /** Another way to start the same thing, as a symbol before the words. */
  variant?: { icon: IconName; accessibilityLabel: string; onPress: () => void };
}

/**
 * The one action a tab exists for, in the bar's trailing slot.
 *
 * iOS: a plain native bar button, the label in the bar's own ink, as Edit is. The
 * place and a step more weight say it is the first action. Not UIKit's prominent
 * style: Apple keeps that for finishing a task (Done, Submit), and UIKit picks the
 * label's colour itself, so Dark's white tint came out as white on white.
 *
 * Android: a Material text button, which is tinted by convention.
 *
 * MOUNT IT DIFFERENTLY ON EACH. On iOS it draws nothing where it stands and adds
 * itself to the header of the screen around it, so the screen renders it. On
 * Android it is the header view, so the layout passes it as `rightComponent`.
 */
export function HeaderPrimaryAction(props: HeaderPrimaryActionProps) {
  if (Platform.OS === 'ios') return <PlainBarButton {...props} />;
  const { variant, ...primary } = props;
  if (!variant) return <HeaderTextButton {...primary} />;
  // The words have their own haptic. The symbol, a plain header button, has none.
  const handleVariantPress = () => {
    selectionFeedback();
    variant.onPress();
  };
  return (
    <View style={styles.pair}>
      <TransparentHeaderButton
        {...variant}
        disabled={primary.loading}
        onPress={handleVariantPress}
      />
      <HeaderTextButton {...primary} />
    </View>
  );
}

function PlainBarButton({ title, onPress, loading = false, variant }: HeaderPrimaryActionProps) {
  const colors = useColors();
  // A bar button has no press lock or haptic of its own.
  const handlePress = usePressLock(() => {
    selectionFeedback();
    onPress();
  });
  const handleVariantPress = usePressLock(() => {
    selectionFeedback();
    variant?.onPress();
  });
  const variantSymbol = variant && ICON_SYMBOLS[variant.icon].ios;

  return (
    <Stack.Toolbar placement="right">
      {variant && variantSymbol && (
        <Stack.Toolbar.Button
          accessibilityLabel={variant.accessibilityLabel}
          disabled={loading}
          icon={variantSymbol}
          tintColor={colors.text}
          onPress={handleVariantPress}
        />
      )}
      {loading ? (
        <Stack.Toolbar.View>
          <View
            accessible
            accessibilityLabel={title}
            accessibilityRole="button"
            accessibilityState={{ busy: true, disabled: true }}
            style={IOS_HEADER_CONTAINER}
          >
            <Spinner accessibilityLabel={null} size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM} />
          </View>
        </Stack.Toolbar.View>
      ) : (
        <Stack.Toolbar.Button
          accessibilityLabel={title}
          // The weight as well as the face: the bar's default is regular, and
          // UIKit would look that weight up in the family instead.
          style={{
            color: colors.text,
            fontFamily: FONTS.ENGLISH_MEDIUM,
            fontWeight: '500',
          }}
          onPress={handlePress}
        >
          {title}
        </Stack.Toolbar.Button>
      )}
    </Stack.Toolbar>
  );
}

const styles = StyleSheet.create({
  pair: {
    alignItems: 'center',
    flexDirection: 'row',
  },
});
