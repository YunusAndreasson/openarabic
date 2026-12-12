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
  return (
    <View style={styles.actions}>
      <ThemedButton
        fullWidth
        allowTitleWrap
        title={STRINGS.CREATE_ACCOUNT}
        onPress={() => router.navigate(getAccountRoute(saveIntent, 'sign-up'))}
      />
      <ThemedButton
        fullWidth
        allowTitleWrap
        variant="outlined"
        title={STRINGS.SIGN_IN}
        onPress={() => router.navigate(getAccountRoute(saveIntent))}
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
      <View style={[styles.mark, { backgroundColor: colors.tintBackground }]}>
        <Icon name="school-outline" color={colors.tint} size={LAYOUT.BUTTON.ICON_SIZE.HERO} />
      </View>
      <ThemedText type="heading2" align="center" accessibilityRole="header">
        {STRINGS.PRACTICE_GATE_TITLE}
      </ThemedText>
      <ThemedText align="center" colorName="secondaryText" style={styles.hint}>
        {STRINGS.PRACTICE_GATE_HINT}
      </ThemedText>
      <AccountGateActions />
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
    flexGrow: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH + LAYOUT.SPACING.XXLARGE,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    paddingTop: LAYOUT.SPACING.LARGE,
    gap: LAYOUT.SPACING.SMALL,
  },
  mark: {
    alignSelf: 'center',
    padding: LAYOUT.SPACING.LARGE,
    marginBottom: LAYOUT.SPACING.SMALL,
    borderRadius: LAYOUT.BORDER_RADIUS.PILL,
  },
  hint: { marginBottom: LAYOUT.SPACING.LARGE },
  actions: { gap: LAYOUT.SPACING.SMALL },
});
