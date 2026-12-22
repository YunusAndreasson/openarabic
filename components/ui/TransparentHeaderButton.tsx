import { HeaderIconButton } from '@/components/ui/HeaderIconButton';
import type { IconName } from '@/components/ui/Icon';
import { memo } from 'react';

import type { IconButtonSize } from '@/constants/iconButton';
import { useColors } from '@/hooks/theme/useColors';

export interface TransparentHeaderButtonProps {
  /** Icon name (see constants/icons.ts) */
  icon: IconName;
  /** What the button does, for screen readers — it is icon-only. */
  accessibilityLabel: string;
  /** Press handler */
  onPress: () => void;
  /** Long press handler */
  onLongPress?: () => void;
  /** Icon colour. Defaults to the title's ink; pass the tint for a selected state. */
  iconColor?: string;
  /** Button size - determines width, height, and icon size */
  size?: IconButtonSize;
  /** Which side of the bar it sits on; the glyph lines up with that gutter. */
  edge?: 'leading' | 'trailing';
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Test ID for testing */
  testID?: string;
}

/**
 * Header icon button with a transparent background, in the title's ink. Tint is
 * left for the text actions beside it and for a control that is switched on.
 * Used for native iOS glass effect in navigation headers.
 *
 * This component standardizes the common pattern of:
 * ```
 * <HeaderIconButton
 *   backgroundColor={colors.transparent}
 *   ...
 * />
 * ```
 *
 * @example
 * <TransparentHeaderButton
 *   icon="close"
 *   accessibilityLabel="Close"
 *   onPress={handleClose}
 * />
 */
export const TransparentHeaderButton = memo<TransparentHeaderButtonProps>(
  ({
    icon,
    accessibilityLabel,
    onPress,
    onLongPress,
    iconColor,
    size = 'medium',
    edge,
    disabled = false,
    testID,
  }) => {
    const colors = useColors();

    return (
      <HeaderIconButton
        accessibilityLabel={accessibilityLabel}
        backgroundColor={colors.transparent}
        disabled={disabled}
        icon={icon}
        iconColor={iconColor ?? colors.text}
        size={size}
        edge={edge}
        testID={testID}
        onLongPress={onLongPress}
        onPress={onPress}
      />
    );
  },
);

TransparentHeaderButton.displayName = 'TransparentHeaderButton';
