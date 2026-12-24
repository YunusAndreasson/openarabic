import { router } from 'expo-router';

import { SettingsCard, SettingsSection } from '@/components/account';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';

/** Which account is signed in, first on the screen; everything done to it is inside. */
export const AccountRow = ({ email }: { email: string }) => (
  <SettingsSection>
    <SettingsCard
      icon="person-circle-outline"
      label={STRINGS.ACCOUNT}
      subtitle={email}
      rightType="chevron"
      onPress={() => router.push(ROUTE_PATHS.ACCOUNT_PROFILE)}
    />
  </SettingsSection>
);

AccountRow.displayName = 'AccountRow';
