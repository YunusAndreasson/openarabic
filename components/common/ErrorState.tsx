import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui/Icon';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';

// Define ErrorStateProps inline
interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

/**
 * Something failed, and what to do about it. The status colour marks the icon
 * and nothing else, as on a toast: the message is there to be read.
 */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <Icon
        accessible={false}
        importantForAccessibility="no"
        name="alert-circle"
        color={colors.error}
        size={LAYOUT.BUTTON.ICON_SIZE.LARGE}
      />
      <View accessibilityLiveRegion="polite" style={styles.textContainer}>
        <ThemedText align="center" type="body">
          {message}
        </ThemedText>
      </View>
      {onRetry ? (
        <View style={styles.buttonContainer}>
          <ThemedButton variant="tonal" title={STRINGS.RETRY} onPress={onRetry} allowTitleWrap />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  buttonContainer: {
    marginTop: LAYOUT.SPACING.MEDIUM,
  },
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: LAYOUT.SPACING.LARGE,
  },
  textContainer: {
    marginTop: LAYOUT.SPACING.SMALL,
    marginBottom: LAYOUT.SPACING.MEDIUM,
  },
});
