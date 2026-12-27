import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type AlertButton,
} from 'react-native';

import { ThemedButton } from '@/components/primitives/ThemedButton';
import { ThemedText } from '@/components/primitives/ThemedText';
import { getElevation } from '@/constants/elevation';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { closeAlert, pendingAlerts, type AppAlert } from '@/utils/showAlert';

const MAX_WIDTH = 360;
const MAX_HEIGHT_RATIO = 0.8;
/** Past this, two labels no longer share a row on a narrow phone. */
const ROW_LABEL_LENGTH = 10;
const ROW_FONT_SCALE = 1.3;

const isCancel = (button: AlertButton) => button.style === 'cancel';

/** The Android alert `showAlert` asked for. Mounted once, at the root. */
export function AlertDialogHost() {
  const [alert] = pendingAlerts.useValue();
  return alert ? <AlertDialog key={alert.id} alert={alert} /> : null;
}

function AlertDialog({ alert: { id, title, message, buttons, options } }: { alert: AppAlert }) {
  const colors = useColors();
  const { height, width, fontScale } = useWindowDimensions();

  const dismiss = () => {
    if (!options?.cancelable) return;
    closeAlert(id);
    options.onDismiss?.();
  };

  const actions = buttons.filter(button => !isCancel(button));
  const isRow =
    buttons.length === 2 &&
    fontScale <= ROW_FONT_SCALE &&
    buttons.every(({ text = '' }) => text.length <= ROW_LABEL_LENGTH);
  // Side by side the answer sits last, under the thumb; stacked it comes first.
  const cancels = buttons.filter(isCancel);
  const ordered = isRow ? [...cancels, ...actions] : [...actions, ...cancels];

  return (
    <Modal
      visible
      transparent
      navigationBarTranslucent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={dismiss}
    >
      {/* Sized to the window: `flex: 1` in an Android Modal stops short of the system bars. */}
      <Pressable
        accessible={false}
        style={[styles.backdrop, { height, backgroundColor: colors.backdropOverlay }]}
        onPress={dismiss}
      >
        <Pressable
          accessible={false}
          style={[
            styles.card,
            getElevation(colors, 'MODAL'),
            {
              backgroundColor: colors.elevation2,
              maxHeight: height * MAX_HEIGHT_RATIO,
              width: Math.min(width - LAYOUT.SPACING.XLARGE * 2, MAX_WIDTH),
            },
          ]}
        >
          {/* Long copy scrolls, so large text can never push the answers off screen. */}
          <ScrollView
            alwaysBounceVertical={false}
            style={styles.copy}
            contentContainerStyle={styles.copyContent}
          >
            <ThemedText accessibilityRole="header" type="heading3">
              {title}
            </ThemedText>
            {message ? (
              <ThemedText colorName="secondaryText" type="body">
                {message}
              </ThemedText>
            ) : null}
          </ScrollView>
          <View style={isRow ? styles.row : styles.stack}>
            {ordered.map(button => (
              <ThemedButton
                key={button.text}
                allowTitleWrap
                fullWidth={!isRow}
                // As silent as iOS's own alert. What the answer does reports itself.
                hapticType="none"
                style={isRow && styles.rowButton}
                title={button.text ?? ''}
                tone={button.style === 'destructive' ? 'destructive' : 'default'}
                variant={isCancel(button) ? 'outlined' : actions.length > 1 ? 'tonal' : 'filled'}
                onPress={() => {
                  closeAlert(id);
                  button.onPress?.();
                }}
              />
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: LAYOUT.BORDER_RADIUS.SHEET,
    gap: LAYOUT.SPACING.XLARGE,
    padding: LAYOUT.SPACING.XLARGE,
  },
  copy: {
    flexGrow: 0,
    flexShrink: 1,
  },
  copyContent: {
    gap: LAYOUT.SPACING.SMALL,
  },
  row: {
    flexDirection: 'row',
    gap: LAYOUT.SPACING.SMALL,
  },
  rowButton: {
    flex: 1,
    paddingHorizontal: LAYOUT.SPACING.SMALL,
  },
  stack: {
    gap: LAYOUT.SPACING.SMALL,
  },
});
