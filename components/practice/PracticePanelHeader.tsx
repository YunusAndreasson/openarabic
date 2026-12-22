import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { DisclosureChevron } from '@/components/ui';
import { LAYOUT } from '@/constants/layout';

interface PracticePanelHeaderProps {
  label: string;
  /**
   * Draw the chevron. Pass `onPress != null`: a panel that does not navigate
   * must not advertise a destination it does not have.
   */
  showDisclosure: boolean;
}

/**
 * The line every panel on the practice screen opens with: what the figure under
 * it counts, and a chevron when the panel leads somewhere.
 *
 * The chevron rides on the label because the label is what it opens. It used to
 * sit wherever each panel had room — at the end of a caption on two, beside the
 * number on the others — so one screen had two ways of saying the same thing.
 */
export function PracticePanelHeader({ label, showDisclosure }: PracticePanelHeaderProps) {
  return (
    <View style={styles.header}>
      <ThemedText type="label" colorName="secondaryText" style={styles.label}>
        {label}
      </ThemedText>
      {showDisclosure && <DisclosureChevron />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: LAYOUT.SPACING.TINY,
  },
  label: { flexShrink: 1 },
});
