import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/common';
import { ThemedText } from '@/components/primitives/ThemedText';
import { DisclosureChevron, Icon, type IconName, Toggle } from '@/components/ui';
import { LAYOUT, MIN_TOUCH_TARGET } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';
import { useTextLayout } from '@/hooks/ui/useTextLayout';
import { toggleFeedback } from '@/utils/haptics';

interface BaseSettingsCardProps {
  icon: IconName;
  label: string;
  subtitle?: string;
  iconColor?: string;
  textColor?: 'default' | 'error';
  backgroundColor?: string;
  onPress?: () => void;
}

interface ChevronCardProps extends BaseSettingsCardProps {
  rightType: 'chevron';
}

interface ExternalLinkCardProps extends BaseSettingsCardProps {
  rightType: 'external';
}

interface TextChevronCardProps extends BaseSettingsCardProps {
  rightType: 'text-chevron';
  rightText: string;
}

/** The face of a `SettingsMenuCard`: the value, and the glyph of a list that opens in place. */
interface MenuCardProps extends BaseSettingsCardProps {
  rightType: 'menu';
  rightText: string;
}

/** A row that does something at once: the verb at its end says what. */
interface ActionCardProps extends BaseSettingsCardProps {
  rightType: 'action';
  actionLabel: string;
}

interface ToggleCardProps extends BaseSettingsCardProps {
  rightType: 'toggle';
  toggleValue: boolean;
  onToggleChange: (value: boolean) => void;
}

interface CustomCardProps extends BaseSettingsCardProps {
  rightType: 'custom';
  rightComponent: ReactNode;
}

/**
 * No affordance. Also what an omitted `rightType` means: such a row is static
 * ("Signed in as") or opens an alert ("Sign out"), and the chevron it used to
 * get by default promised a destination neither has.
 */
interface NoneCardProps extends BaseSettingsCardProps {
  rightType?: 'none';
}

type SettingsCardProps =
  | ChevronCardProps
  | ExternalLinkCardProps
  | TextChevronCardProps
  | MenuCardProps
  | ActionCardProps
  | ToggleCardProps
  | CustomCardProps
  | NoneCardProps;

/**
 * Reusable settings card component that handles all common patterns
 * in the Account screen (icon + label + optional subtitle + right side content)
 */
export const SettingsCard = memo((props: SettingsCardProps) => {
  const colors = useColors();
  const { crowded } = useTextLayout();
  const valueText =
    props.rightType === 'text-chevron' || props.rightType === 'menu' ? props.rightText : undefined;
  const stackValue = (valueText !== undefined || props.rightType === 'custom') && crowded;
  const {
    icon,
    label,
    subtitle,
    // Neutral: a settings glyph names its row. The accent is left to the values
    // and switches that can be changed.
    iconColor = colors.secondaryText,
    textColor = 'default',
    backgroundColor,
    onPress,
  } = props;

  const cardStyle = backgroundColor ? [styles.card, { backgroundColor }] : styles.card;
  // A fixed-width slot, so a chevron and the open-in-new symbol end on the same
  // edge down the list.
  const navigationIndicator = (
    <View style={styles.chevron}>
      {props.rightType === 'external' ? (
        <Icon
          color={colors.textTertiary}
          name="open-outline"
          size={LAYOUT.BUTTON.ICON_SIZE.SMALL}
        />
      ) : props.rightType === 'menu' ? (
        <Icon
          accessible={false}
          importantForAccessibility="no"
          color={colors.textTertiary}
          name="chevron-expand"
          size={LAYOUT.BUTTON.ICON_SIZE.SMALL}
        />
      ) : (
        <DisclosureChevron />
      )}
    </View>
  );

  // Render right side based on type
  const renderRight = () => {
    switch (props.rightType) {
      case 'toggle':
        return <Toggle value={props.toggleValue} />;

      case 'text-chevron':
      case 'menu':
        if (stackValue) return navigationIndicator;
        return (
          <View style={styles.rightValue}>
            <ThemedText type="body" colorName="textTertiary">
              {props.rightText}
            </ThemedText>
            {navigationIndicator}
          </View>
        );

      case 'custom':
        return stackValue ? null : props.rightComponent;

      case 'action':
        return (
          <ThemedText type="body" weight="medium" colorName="tint">
            {props.actionLabel}
          </ThemedText>
        );

      case 'chevron':
      case 'external':
        return navigationIndicator;

      case 'none':
      default:
        return null;
    }
  };

  // A toggle row is one control: a tap anywhere on it flips the switch, and it
  // is announced as a switch with its state. The switch at its end only draws
  // that state (see Toggle), so nothing handles the tap twice.
  const isToggleRow = props.rightType === 'toggle';
  // On iOS a menu row's press belongs to the menu around it, so it is a plain view
  // here and has to say what it is.
  const isMenuRow = props.rightType === 'menu';
  const handleToggleRowPress = () => {
    if (props.rightType !== 'toggle') return;
    const on = !props.toggleValue;
    props.onToggleChange(on);
    toggleFeedback(on);
  };

  return (
    <BaseCard
      elevation="none"
      pressFeedback="highlight"
      style={cardStyle}
      contentStyle={styles.cardContent}
      onPress={isToggleRow ? handleToggleRowPress : onPress}
      accessibilityRole={isToggleRow ? 'switch' : isMenuRow ? 'button' : undefined}
      accessibilityState={props.rightType === 'toggle' ? { checked: props.toggleValue } : undefined}
      accessibilityLabel={
        isToggleRow || isMenuRow
          ? [label, valueText, subtitle].filter(Boolean).join('. ')
          : undefined
      }
    >
      <View style={styles.content}>
        <View style={styles.left}>
          <View style={styles.iconContainer}>
            <Icon color={iconColor} name={icon} size={LAYOUT.BUTTON.ICON_SIZE.MEDIUM} />
          </View>
          <View style={styles.textContainer}>
            <ThemedText type="body" colorName={textColor === 'error' ? 'error' : 'text'}>
              {label}
            </ThemedText>
            {subtitle && (
              <ThemedText style={styles.subtitle} type="caption">
                {subtitle}
              </ThemedText>
            )}
            {stackValue && valueText !== undefined && (
              <ThemedText colorName="textTertiary" style={styles.subtitle} type="body">
                {valueText}
              </ThemedText>
            )}
            {stackValue && props.rightType === 'custom' && (
              <View style={styles.subtitle}>{props.rightComponent}</View>
            )}
          </View>
        </View>
        {renderRight()}
      </View>
    </BaseCard>
  );
});

SettingsCard.displayName = 'SettingsCard';

const styles = StyleSheet.create({
  card: {
    // SettingsSection owns the group's rounded surface and elevation.
    borderRadius: LAYOUT.BORDER_RADIUS.NONE,
  },
  cardContent: {
    minHeight: MIN_TOUCH_TARGET.LARGE + LAYOUT.SPACING.TINY,
    justifyContent: 'center',
    paddingHorizontal: LAYOUT.SPACING.LARGE,
    paddingVertical: LAYOUT.SPACING.MEDIUM,
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: LAYOUT.SPACING.SMALL,
  },
  left: {
    alignItems: 'center',
    flexDirection: 'row',
    flex: 1,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: LAYOUT.BUTTON.ICON_SIZE.MEDIUM,
  },
  textContainer: {
    marginLeft: LAYOUT.SPACING.MEDIUM,
    flex: 1,
  },
  subtitle: {
    marginTop: LAYOUT.SPACING.TINY,
  },
  rightValue: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.TINY,
    flexShrink: 1,
  },
  chevron: {
    alignItems: 'flex-end',
    minWidth: LAYOUT.BUTTON.ICON_SIZE.MEDIUM,
  },
});
