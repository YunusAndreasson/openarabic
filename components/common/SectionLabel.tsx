import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { StyleSheet, View } from 'react-native';

type SectionLabelDensity = 'comfortable' | 'compact' | 'first';

interface SectionLabelProps {
  /** The label text, in sentence case */
  title: string;
  /** Optional subtitle displayed below the title in secondary color */
  subtitle?: string;
  /** The parent already supplies the screen gutter. */
  flush?: boolean;
  /**
   * Vertical rhythm:
   * - `comfortable` (default): 24px top — clear separation between top-level sections
   * - `compact`: 16px top — for back-to-back rails inside the same group
   * - `first`: 12px top — for the first section on a screen (avoids extra gap below header)
   */
  density?: SectionLabelDensity;
}

const DENSITY_TOP_PADDING: Record<SectionLabelDensity, number> = {
  comfortable: LAYOUT.SPACING.XLARGE, // 24
  compact: LAYOUT.SPACING.LARGE, // 16
  first: LAYOUT.SCREEN_TOP_PADDING,
};

/**
 * Section heading for filter lists and grouped content.
 *
 * Example: Topics, Continue reading, Featured, Appearance.
 */
export const SectionLabel = ({
  title,
  subtitle,
  flush = false,
  density = 'comfortable',
}: SectionLabelProps) => (
  <View
    style={[
      !flush && LAYOUT.COMMON_STYLES.CONTENT_CONTAINER,
      { paddingTop: DENSITY_TOP_PADDING[density], paddingBottom: LAYOUT.SPACING.SMALL },
    ]}
  >
    <ThemedText accessibilityRole="header" type="heading3">
      {title}
    </ThemedText>
    {subtitle ? (
      <ThemedText type="caption" colorName="secondaryText" style={styles.subtitle}>
        {subtitle}
      </ThemedText>
    ) : null}
  </View>
);

SectionLabel.displayName = 'SectionLabel';

const styles = StyleSheet.create({
  subtitle: {
    marginTop: LAYOUT.SPACING.TINY, // 4px
  },
});
