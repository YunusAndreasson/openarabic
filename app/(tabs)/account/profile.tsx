import { router } from 'expo-router';

import { SettingsCard, SettingsSection } from '@/components/account';
import { ScreenScaffold } from '@/components/common';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useAccountActions } from '@/hooks/account';
import { useAuth } from '@/hooks/auth/useAuth';
import { useColors } from '@/hooks/theme/useColors';

/**
 * The signed-in account: its address and the way out, then, apart from them,
 * what cannot be undone. Red marks the one row that takes the account with it.
 */
export default function ProfileScreen() {
  const colors = useColors();
  const { user } = useAuth();
  const { handleSignOut, handleDeleteReadingProgress } = useAccountActions();

  return (
    <ScreenScaffold>
      <SettingsSection>
        <SettingsCard
          icon="person-circle-outline"
          label={STRINGS.SIGNED_IN_AS}
          subtitle={user?.email || STRINGS.NO_EMAIL}
        />
        <SettingsCard icon="log-out" label={STRINGS.SIGN_OUT} onPress={handleSignOut} />
      </SettingsSection>
      <SettingsSection>
        <SettingsCard
          icon="trash-outline"
          label={STRINGS.RESET_READING_PROGRESS}
          onPress={handleDeleteReadingProgress}
        />
        <SettingsCard
          icon="trash-outline"
          label={STRINGS.DELETE_ACCOUNT}
          rightType="chevron"
          iconColor={colors.error}
          textColor="error"
          onPress={() => router.push(ROUTE_PATHS.ACCOUNT_DELETE_ACCOUNT)}
        />
      </SettingsSection>
    </ScreenScaffold>
  );
}
