import { MenuView } from '@expo/ui/community/menu';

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
      <SettingsCard
        icon={icon}
        label={label}
        subtitle={subtitle}
        rightType="menu"
        rightText={options.find(({ id }) => id === value)?.title ?? ''}
      />
    </MenuView>
  );
}
