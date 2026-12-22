import { useEffect, useRef } from 'react';
import { router, useIsFocused } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CenteredTabState } from '@/components/common/CenteredTabState';
import { KhatimMark } from '@/components/common/KhatimMark';
import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { Icon } from '@/components/ui';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { analytics } from '@/services/analytics';
import { LAYOUT } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { getAccountRoute } from '@/utils/routeBuilders';

type PreviewSource = 'practice' | 'save_word';

export function trackGuestVoiceAction(
  source: PreviewSource,
  action: 'sign-up' | 'sign-in' | 'keep_reading',
) {
  void analytics.track(ANALYTICS_EVENTS.VOICE_GUEST_ACTION, { source, action });
}

export function AccountGateActions({
  saveIntent,
  preview,
  layout = 'stacked',
}: {
  saveIntent?: string;
  preview?: PreviewSource;
  /** `row` sets the two side by side, Sign in the quieter; large text stacks them. */
  layout?: 'stacked' | 'row';
}) {
  const { crowded } = useTextLayout();
  const inRow = layout === 'row' && !crowded;
  const focused = useIsFocused();
  const shown = useRef(false);
  useEffect(() => {
    if (!focused || !preview || shown.current) return;
    shown.current = true;
    void analytics.track(ANALYTICS_EVENTS.VOICE_GUEST_PREVIEW, { source: preview });
  }, [focused, preview]);

  function enter(mode: 'sign-in' | 'sign-up') {
    if (preview) trackGuestVoiceAction(preview, mode);
    router.navigate(getAccountRoute(saveIntent, mode === 'sign-up' ? mode : undefined));
  }

  return (
    <View style={[styles.actions, inRow && styles.actionsRow]}>
      <ThemedButton
        fullWidth={!inRow}
        allowTitleWrap
        style={inRow && styles.actionInRow}
        title={STRINGS.CREATE_ACCOUNT}
        onPress={() => enter('sign-up')}
      />
      <ThemedButton
        fullWidth={!inRow}
        allowTitleWrap
        style={inRow && styles.actionInRow}
        variant={layout === 'row' ? 'tonal' : 'outlined'}
        title={STRINGS.SIGN_IN}
        onPress={() => enter('sign-in')}
      />
    </View>
  );
}

export function PracticeGate() {
  const colors = useColors();

  return (
    <CenteredTabState>
      <View style={styles.page}>
        <View style={styles.mark}>
          <KhatimMark glyphSize={LAYOUT.BUTTON.ICON_SIZE.HERO}>
            <Icon name="school-outline" color={colors.tint} size={LAYOUT.BUTTON.ICON_SIZE.HERO} />
          </KhatimMark>
        </View>
        <ThemedText type="heading2" align="center" accessibilityRole="header">
          {STRINGS.PRACTICE_GATE_TITLE}
        </ThemedText>
        <ThemedText align="center" colorName="secondaryText" style={styles.hint}>
          {STRINGS.PRACTICE_GATE_HINT}
        </ThemedText>
        <AccountGateActions preview="practice" />
        <ThemedButton
          allowTitleWrap
          variant="ghost"
          title={STRINGS.KEEP_READING}
          onPress={() => {
            trackGuestVoiceAction('practice', 'keep_reading');
            router.navigate(ROUTE_PATHS.EXPLORE_TAB);
          }}
        />
      </View>
    </CenteredTabState>
  );
}

const styles = StyleSheet.create({
  page: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: LAYOUT.EMPTY_STATE.HINT_MAX_WIDTH + LAYOUT.SPACING.XXLARGE,
    paddingHorizontal: LAYOUT.SCREEN_HORIZONTAL_PADDING,
    gap: LAYOUT.SPACING.SMALL,
  },
  mark: {
    alignSelf: 'center',
    marginBottom: LAYOUT.SPACING.SMALL,
  },
  hint: { marginBottom: LAYOUT.SPACING.LARGE },
  actions: { gap: LAYOUT.SPACING.SMALL },
  actionsRow: { flexDirection: 'row' },
  actionInRow: { flex: 1 },
});
