import { MenuView } from '@expo/ui/community/menu';
import { StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/ui';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { selectionFeedback } from '@/utils/haptics';

import { SettingsCard } from './SettingsCard';

export interface SettingsMenuCardProps<T extends string | number> {
  icon: IconName;
  label: string;
  /** What is happening now ("8 left today"), never what the setting does. */
  subtitle?: string;
  options: readonly { id: T; title: string }[];
  value: T;
  onSelect: (value: T) => void;
}

/**
 * A setting with a handful of values: the phone's own menu opens from the row,
 * marks the current value, and closes on the choice.
 */
export function SettingsMenuCard<T extends string | number>({
  icon,
  label,
  subtitle,
  options,
  value,
  onSelect,
}: SettingsMenuCardProps<T>) {
  const colorScheme = useNativeColorScheme();

  const actions = options.map(({ id, title }) => ({
    id: String(id),
    title,
    state: id === value ? ('on' as const) : ('off' as const),
  }));

  return (
    <MenuView
      actions={actions}
      colorScheme={colorScheme}
      onPressAction={({ nativeEvent }) => {
        const chosen = options.find(({ id }) => String(id) === nativeEvent.event);
        if (!chosen || chosen.id === value) return;
        selectionFeedback();
        onSelect(chosen.id);
      }}
    >
      {/* `collapsable` keeps this view native: the menu reads its size from it. */}
      <View collapsable={false} style={styles.fullWidth}>
        <SettingsCard
          icon={icon}
          label={label}
          subtitle={subtitle}
          rightType="menu"
          rightText={options.find(({ id }) => id === value)?.title ?? ''}
        />
      </View>
    </MenuView>
  );
}

const styles = StyleSheet.create({
  // The menu lays its trigger out at no more than the row's width, not at exactly
  // that. Without a width of its own the row shrinks to its value, the label gets
  // no room, and the value is drawn over the icon.
  fullWidth: {
    width: '100%',
  },
});
