import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';

/**
 * Email authentication navigation buttons (Sign In / Create Account).
 */
export function EmailAuthOptions({
  creating,
  onSelect,
}: {
  creating: boolean;
  onSelect: (form: 'sign-in' | 'sign-up') => void;
}): JSX.Element {
  const signIn = (
    <ThemedButton
      variant={creating ? 'ghost' : 'filled'}
      allowTitleWrap
      title={STRINGS.SIGN_IN_WITH_EMAIL}
      icon="mail-outline"
      testID="navigate-to-sign-in-button"
      onPress={() => onSelect('sign-in')}
    />
  );
  const signUp = (
    <ThemedButton
      variant={creating ? 'filled' : 'ghost'}
      allowTitleWrap
      title={STRINGS.CREATE_ACCOUNT_WITH_EMAIL}
      icon="mail-outline"
      testID="navigate-to-sign-up-button"
      onPress={() => onSelect('sign-up')}
    />
  );

  return (
    <View style={styles.container}>
      {creating ? signUp : signIn}
      {creating ? signIn : signUp}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: LAYOUT.SPACING.MEDIUM,
    width: '100%',
  },
});
