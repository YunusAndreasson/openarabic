import type { ReactNode } from 'react';
import { Children, isValidElement, memo } from 'react';
import { StyleSheet } from 'react-native';

import { BaseCard, ListSeparator, SectionLabel } from '@/components/common';
import { LAYOUT } from '@/constants/layout';
import { useColors } from '@/hooks/theme/useColors';

interface SettingsSectionProps {
  /** Omit for a group its rows already name, or the only one on its screen. */
  title?: string;
  /**
   * A caveat the whole group shares, shown under the label.
   *
   * Prefer this to repeating the same qualifier on every row. Leave it off when
   * the label already says it.
   */
  subtitle?: string;
  children: ReactNode;
}

/**
 * Reusable section container for Account screen
 * Handles section title + card wrapper + dividers between items
 */
export const SettingsSection = memo(({ title, subtitle, children }: SettingsSectionProps) => {
  // Add dividers between children
  const childrenArray = Children.toArray(children);
  const childrenWithDividers = childrenArray.reduce<ReactNode[]>((acc, child, index) => {
    acc.push(child);
    if (index < childrenArray.length - 1) {
      // Use child key to generate unique divider key (safer than index)
      const childKey = isValidElement(child) && child.key ? child.key : index;
      acc.push(<Divider key={`divider-${childKey}`} />);
    }
    return acc;
  }, []);

  return (
    <>
      {title !== undefined && (
        <SectionLabel variant="quiet" title={title} subtitle={subtitle} flush />
      )}
      <BaseCard style={title === undefined && styles.untitled}>{childrenWithDividers}</BaseCard>
    </>
  );
});

SettingsSection.displayName = 'SettingsSection';

// The rule between rows, inset past the icon column so it lines up with the
// row labels. Wraps the shared ListSeparator rather than re-declaring a View.
const Divider = memo(() => {
  const colors = useColors();
  return (
    <ListSeparator
      color={colors.cardBorder}
      height={ListSeparator.RULE_HEIGHT}
      inset={DIVIDER_INSET}
      style={styles.divider}
    />
  );
});
Divider.displayName = 'Divider';

/** Row padding + icon + text margin: the rule starts where the labels do. */
const DIVIDER_INSET = LAYOUT.SPACING.LARGE + LAYOUT.BUTTON.ICON_SIZE.MEDIUM + LAYOUT.SPACING.MEDIUM;

const styles = StyleSheet.create({
  // The room a label would have made.
  untitled: {
    marginTop: LAYOUT.SPACING.LARGE,
  },
  divider: {
    opacity: LAYOUT.OPACITY.ACTIVE,
  },
});
