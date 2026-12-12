import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui';
import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useMiniPlayerClearance } from '@/hooks/audio/useMiniPlayerClearance';
import { useColors } from '@/hooks/theme/useColors';
import { getAccountRoute } from '@/utils/routeBuilders';

export function AccountGateActions({ saveIntent }: { saveIntent?: string }) {
  const openAccount = () => router.navigate(getAccountRoute(saveIntent));
  return (
    <View style={styles.actions}>
      <ThemedButton fullWidth allowTitleWrap title={STRINGS.CREATE_ACCOUNT} onPress={openAccount} />
      <ThemedButton
        fullWidth
        allowTitleWrap
        variant="outlined"
        title={STRINGS.SIGN_IN}
        onPress={openAccount}
      />
    </View>
  );
}

export function PracticeGate() {
  const colors = useColors();
  const clearance = useMiniPlayerClearance();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.page, { paddingBottom: clearance }]}
    >
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.elevation1, borderColor: colors.cardBorder },
        ]}
      >
        <View style={[styles.mark, { backgroundColor: colors.tint }]}>
          <Icon name="school-outline" color={colors.onTint} size={LAYOUT.BUTTON.ICON_SIZE.LARGE} />
        </View>
        <ThemedText type="heading1" accessibilityRole="header">
          {STRINGS.PRACTICE_GATE_TITLE}
        </ThemedText>
        <AccountGateActions />
      </View>
      <ThemedButton
        allowTitleWrap
        variant="ghost"
        title={STRINGS.KEEP_READING}
        onPress={() => router.navigate(ROUTE_PATHS.EXPLORE_TAB)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    ...LAYOUT.COMMON_STYLES.CONTENT_CONTAINER,
    gap: LAYOUT.SPACING.MEDIUM,
    paddingTop: LAYOUT.SPACING.MEDIUM,
  },
  hero: {
    padding: LAYOUT.SPACING.XLARGE,
    gap: LAYOUT.SPACING.MEDIUM,
    borderRadius: LAYOUT.BORDER_RADIUS.LARGE,
    borderWidth: LAYOUT.BORDER.WIDTH.NORMAL,
  },
  mark: {
    alignSelf: 'flex-start',
    padding: LAYOUT.SPACING.MEDIUM,
    borderRadius: LAYOUT.BORDER_RADIUS.MEDIUM,
  },
  actions: { gap: LAYOUT.SPACING.SMALL },
});
