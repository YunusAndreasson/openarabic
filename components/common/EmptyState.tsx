import { Icon, type IconName } from '@/components/ui/Icon';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT, LINE_HEIGHT_MULTIPLIERS } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';

interface EmptyStateAction {
  label: string;
  onPress: () => void;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
}

interface EmptyStateProps {
  icon: IconName;
  title: string;
  hint?: string;
  iconSize?: number;
  action?: EmptyStateAction;
}

export function EmptyState({
  icon,
  title,
  hint,
  iconSize = LAYOUT.BUTTON.ICON_SIZE.HERO,
  action,
}: EmptyStateProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Icon name={icon} size={iconSize} color={colors.textTertiary} />
      </View>

      <ThemedText type="heading3" style={styles.title}>
        {title}
      </ThemedText>

      {hint ? (
        <View style={styles.hintContainer}>
          <ThemedText style={styles.hint} type="caption" colorName="secondaryText">
            {hint}
          </ThemedText>
        </View>
      ) : null}

      {action && (
        <View style={styles.actions}>
          <ThemedButton
            title={action.label}
            icon={action.icon}
            onPress={action.onPress}
            variant="filled"
            size="medium"
            loading={action.loading}
            disabled={action.disabled}
            allowTitleWrap
            fullWidth
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingBottom: '15%', // Optical center — compensates for tab bar and status bar
    paddingHorizontal: LAYOUT.SPACING.XLARGE,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: LAYOUT.SPACING.MEDIUM, // 12px - tight proximity groups icon with title
  },
  title: {
    textAlign: 'center',
  },
  hintContainer: {
    marginTop: LAYOUT.SPACING.LARGE,
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    width: '100%',
    alignItems: 'center',
  },
  hint: {
    textAlign: 'center',
    lineHeight: LAYOUT.TYPOGRAPHY.SCALE.SMALL * LINE_HEIGHT_MULTIPLIERS.LOOSE, // 1.6x for better readability
  },
  actions: {
    marginTop: LAYOUT.SPACING.XLARGE,
    width: '100%',
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH,
  },
});
