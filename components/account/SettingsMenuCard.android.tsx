import {
  Box,
  DropdownMenuGroup,
  DropdownMenuPopup,
  Host,
  SelectableDropdownMenuItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useNativeColorScheme } from '@/hooks/theme/useThemeDetection';
import { selectedFill } from '@/utils/colorUtils';
import { selectionFeedback } from '@/utils/haptics';

import { SettingsCard } from './SettingsCard';
import type { SettingsMenuCardProps } from './SettingsMenuCard';

export type { SettingsMenuCardProps } from './SettingsMenuCard';

/**
 * Android: Material's menu, opened from a point under the row's value.
 *
 * Not `@expo/ui`'s MenuView, which sizes its trigger to the content, shrinking
 * the row, and colours the current value from a palette the app does not use.
 */
export function SettingsMenuCard<T extends string | number>({
  icon,
  label,
  subtitle,
  options,
  value,
  onSelect,
}: SettingsMenuCardProps<T>) {
  const colors = useColors();
  const colorScheme = useNativeColorScheme();
  const [isOpen, setIsOpen] = useState(false);

  const choose = (id: T) => {
    setIsOpen(false);
    if (id === value) return;
    selectionFeedback();
    onSelect(id);
  };

  return (
    <View>
      <SettingsCard
        icon={icon}
        label={label}
        subtitle={subtitle}
        rightType="menu"
        rightText={options.find(({ id }) => id === value)?.title ?? ''}
        onPress={() => setIsOpen(true)}
      />
      <View style={styles.anchor}>
        <Host colorScheme={colorScheme} matchContents>
          <Box>
            <DropdownMenuPopup expanded={isOpen} onDismissRequest={() => setIsOpen(false)}>
              <DropdownMenuGroup containerColor={colors.elevation2}>
                {options.map(({ id, title }, index) => (
                  <SelectableDropdownMenuItem
                    key={id}
                    colors={{
                      containerColor: colors.elevation2,
                      textColor: colors.text,
                      selectedTextColor: colors.text,
                      selectedLeadingIconColor: colors.tint,
                      selectedContainerColor: selectedFill(colors),
                    }}
                    selected={id === value}
                    shapes={{ index, count: options.length }}
                    onClick={() => choose(id)}
                  >
                    <SelectableDropdownMenuItem.Text>
                      <Text>{title}</Text>
                    </SelectableDropdownMenuItem.Text>
                    <SelectableDropdownMenuItem.SelectedLeadingIcon>
                      <Text>✓</Text>
                    </SelectableDropdownMenuItem.SelectedLeadingIcon>
                  </SelectableDropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuPopup>
          </Box>
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    bottom: LAYOUT.SPACING.SMALL,
    position: 'absolute',
    right: LAYOUT.SPACING.MEDIUM,
  },
});
