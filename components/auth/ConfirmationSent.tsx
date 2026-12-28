import { useEffect, type JSX } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui/Icon';
import { LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { fillTemplate } from '@/utils/fillTemplate';

interface ConfirmationSentProps {
  /** Where the confirmation link went. */
  email: string;
  onChangeAddress: () => void;
  onSignIn?: () => void;
}

/**
 * What the sign-up form becomes once its confirmation link is sent.
 *
 * It used to stay a form, its Create account button still live, with a sentence
 * under it telling the learner to open the link and then sign in. The next step
 * is now the button.
 */
export function ConfirmationSent({
  email,
  onChangeAddress,
  onSignIn,
}: ConfirmationSentProps): JSX.Element {
  const colors = useColors();
  const sentTo = fillTemplate(STRINGS.CONFIRMATION_SENT_TEMPLATE, { email });

  // The form that had focus is gone, and nothing on its own says what came instead.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${STRINGS.CHECK_YOUR_EMAIL}. ${sentTo}`);
  }, [sentTo]);

  return (
    <View style={styles.container} testID="confirmation-sent">
      <Icon
        accessible={false}
        importantForAccessibility="no"
        name="mail-outline"
        size={LAYOUT.BUTTON.ICON_SIZE.XLARGE}
        color={colors.tint}
      />
      <View style={styles.message}>
        <ThemedText accessibilityRole="header" type="heading2" align="center">
          {STRINGS.CHECK_YOUR_EMAIL}
        </ThemedText>
        <ThemedText align="center" colorName="secondaryText">
          {sentTo}
        </ThemedText>
      </View>
      <View style={styles.actions}>
        {onSignIn && (
          <ThemedButton
            allowTitleWrap
            fullWidth
            testID="confirmation-sign-in"
            title={STRINGS.SIGN_IN}
            onPress={onSignIn}
          />
        )}
        <ThemedButton
          allowTitleWrap
          fullWidth
          testID="confirmation-change-address"
          title={STRINGS.CHANGE_EMAIL_ADDRESS}
          variant="ghost"
          onPress={onChangeAddress}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: LAYOUT.SPACING.LARGE,
    width: '100%',
  },
  message: { gap: LAYOUT.SPACING.SMALL },
  actions: {
    alignSelf: 'stretch',
    gap: LAYOUT.SPACING.SMALL,
    marginTop: LAYOUT.SPACING.SMALL,
  },
});
