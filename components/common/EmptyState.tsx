import { Icon, type IconName } from '@/components/ui/Icon';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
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
      <View style={[styles.iconContainer, { backgroundColor: colors.tintBackground }]}>
        <Icon name={icon} size={iconSize} color={colors.tint} />
      </View>

      <ThemedText type="heading3" style={styles.title}>
        {title}
      </ThemedText>

      {hint ? (
        <View style={styles.hintContainer}>
          <ThemedText align="center" type="summary">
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
    borderRadius: LAYOUT.BORDER_RADIUS.PILL,
    padding: LAYOUT.SPACING.LARGE,
    marginBottom: LAYOUT.SPACING.LARGE,
  },
  title: {
    textAlign: 'center',
  },
  hintContainer: {
    marginTop: LAYOUT.SPACING.SMALL,
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH,
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    width: '100%',
    alignItems: 'center',
  },
  actions: {
    marginTop: LAYOUT.SPACING.XLARGE,
    width: '100%',
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH,
  },
});
