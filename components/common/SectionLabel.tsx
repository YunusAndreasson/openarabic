import { ThemedText } from '@/components/primitives/ThemedText';
import { LAYOUT } from '@/constants/layout';
import { StyleSheet, View } from 'react-native';

type SectionLabelDensity = 'comfortable' | 'compact' | 'first';

interface SectionLabelProps {
  /** The label text, in sentence case */
  title: string;
  /** Optional subtitle displayed below the title in secondary color */
  subtitle?: string;
  /**
   * `title` heads content on the page. `quiet` names a group whose rows are the
   * content, as in Settings: the label recedes and the rows lead.
   */
  variant?: 'title' | 'quiet';
  /** The parent already supplies the screen gutter. */
  flush?: boolean;
  /**
   * Vertical rhythm:
   * - `comfortable` (default): 28px top, over twice the space below the title,
   *   so a title reads as belonging to what follows it
   * - `compact`: 16px top — for a section at the end of a page of text
   * - `first`: 12px top — for the first section on a screen (avoids extra gap below header)
   */
  density?: SectionLabelDensity;
}

const DENSITY_TOP_PADDING: Record<SectionLabelDensity, number> = {
  comfortable: LAYOUT.SPACING.SECTION, // 28
  compact: LAYOUT.SPACING.LARGE, // 16
  first: LAYOUT.SCREEN_TOP_PADDING,
};

/**
 * Section heading for filter lists and grouped content.
 *
 * Example: Topics, Continue reading, Featured; quiet: Reading, Listening.
 */
export const SectionLabel = ({
  title,
  subtitle,
  variant = 'title',
  flush = false,
  density = 'comfortable',
}: SectionLabelProps) => (
  <View
    style={[
      !flush && LAYOUT.COMMON_STYLES.CONTENT_CONTAINER,
      variant === 'quiet' ? styles.quiet : styles.title,
      density !== 'comfortable' && { paddingTop: DENSITY_TOP_PADDING[density] },
    ]}
  >
    <ThemedText
      accessibilityRole="header"
      type={variant === 'quiet' ? 'overline' : 'sectionTitle'}
      colorName={variant === 'quiet' ? 'secondaryText' : undefined}
    >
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
  title: {
    paddingTop: DENSITY_TOP_PADDING.comfortable,
    paddingBottom: LAYOUT.SPACING.MEDIUM,
  },
  quiet: {
    paddingTop: LAYOUT.SPACING.XLARGE,
    paddingBottom: LAYOUT.SPACING.SMALL,
  },
  subtitle: {
    marginTop: LAYOUT.SPACING.TINY, // 4px
  },
});
