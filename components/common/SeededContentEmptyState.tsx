import { useRouter } from 'expo-router';

import { CenteredTabState } from '@/components/common/CenteredTabState';
import { EmptyState } from '@/components/common/EmptyState';
import type { IconName } from '@/components/ui/Icon';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';

interface SeededContentEmptyStateProps {
  icon: IconName;
  title: string;
  seedLabel: string;
  onSeed: () => void;
  isSeeding: boolean;
  canSeed: boolean;
}

/** Empty content state with the app's shared seed-first, browse-second path. */
export function SeededContentEmptyState({
  icon,
  title,
  seedLabel,
  onSeed,
  isSeeding,
  canSeed,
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
    </CenteredTabState>
  );
}
