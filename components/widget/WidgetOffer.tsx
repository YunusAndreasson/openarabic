import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SettingsCard } from '@/components/account/SettingsCard';
import { GlyphButton } from '@/components/ui/GlyphButton';
import { MIN_TOUCH_TARGET } from '@/constants/layout';
import { ROUTE_PATHS } from '@/constants/routes';
import { STRINGS } from '@/constants/strings';
import { currentReminderSession } from '@/services/reviewReminderJourney';
import {
  hideWidgetOffers,
  recordWidgetChoice,
  type WidgetSurface,
} from '@/services/widgets/placement';
import { showAlert } from '@/utils/showAlert';

export function openWidgetGuide(surface: WidgetSurface) {
  const session = currentReminderSession();
  if (session) void recordWidgetChoice(session, 'widget', surface).catch(() => undefined);
  router.push({ pathname: ROUTE_PATHS.WIDGET_GUIDE, params: { surface } });
}

function confirmHide() {
  showAlert(
    STRINGS.HIDE_WIDGET_SUGGESTIONS,
    STRINGS.HIDE_WIDGET_CONFIRM,
    [
      { text: STRINGS.CANCEL, style: 'cancel' },
      {
        text: STRINGS.HIDE_WIDGET_SUGGESTIONS,
        onPress: () => {
          void hideWidgetOffers().catch(() => showAlert(STRINGS.HIDE_WIDGET_ERROR));
        },
      },
    ],
    { cancelable: true },
  );
}

export function WidgetSettingsEntry({
  surface,
  placed,
}: {
  surface: 'settings' | 'guest_settings';
  placed: boolean;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <SettingsCard
          icon="layers-outline"
          label={STRINGS.HOME_WIDGETS}
          subtitle={
            placed
              ? undefined
              : surface === 'settings'
                ? STRINGS.WIDGET_SETTINGS_HINT
                : STRINGS.WIDGET_GUEST_HINT
          }
          rightType="none"
          onPress={() => openWidgetGuide(surface)}
        />
      </View>
      <GlyphButton
        icon="close"
        accessibilityLabel={STRINGS.HIDE_WIDGET_SUGGESTIONS}
        hitSlop={0}
        style={styles.hide}
        onPress={confirmHide}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1 },
  hide: {
    width: MIN_TOUCH_TARGET.MEDIUM,
    height: MIN_TOUCH_TARGET.MEDIUM,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
