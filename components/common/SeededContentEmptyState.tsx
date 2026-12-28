import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CenteredTabState } from '@/components/common/CenteredTabState';
import { EmptyState } from '@/components/common/EmptyState';
import type { IconName } from '@/components/ui/Icon';
import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';

interface SeededContentEmptyStateProps {
  icon: IconName;
  title: string;
  seedLabel: string;
  onSeed: () => void;
  isSeeding: boolean;
  canSeed: boolean;
  /** A second action, under the first and as wide. */
  children?: ReactNode;
}

/** Empty content state with the app's shared seed-first, browse-second path. */
export function SeededContentEmptyState({
  icon,
  title,
  seedLabel,
  onSeed,
  isSeeding,
  canSeed,
  children,
}: SeededContentEmptyStateProps) {
  const router = useRouter();

  return (
    <CenteredTabState>
      <EmptyState
        inline
        icon={icon}
        title={title}
        action={
          canSeed || isSeeding
            ? {
                label: seedLabel,
                onPress: onSeed,
                icon: 'sparkles-outline',
                loading: isSeeding,
                disabled: isSeeding,
              }
            : {
                label: STRINGS.BROWSE_ARTICLES,
                onPress: () => router.navigate(ROUTE_PATHS.EXPLORE_TAB),
                icon: 'compass-outline',
              }
        }
      />
      {children ? <View style={styles.second}>{children}</View> : null}
    </CenteredTabState>
  );
}

const styles = StyleSheet.create({
  second: {
    alignSelf: 'center',
    marginTop: LAYOUT.SPACING.MEDIUM,
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH + 2 * LAYOUT.SPACING.XLARGE,
    paddingHorizontal: LAYOUT.SPACING.XLARGE,
    width: '100%',
  },
});
