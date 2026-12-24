// Deliberately NOT @expo/ui/community/slider: its SliderProps has no
// onSlidingStart/onSlidingComplete (it does pass accessibilityLabel and -Hint
// through now, though still no accessibilityValue). This slider commits to
// persisted state once per drag (handleSlidingComplete → setFontSize); driving
// that from onValueChange would write to redux-persist on every frame and
// re-render every Arabic sample with it. The community package is not
// deprecated — revisit only if @expo/ui grows a release event.
import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/primitives/ThemedText';
import { ARABIC_FONT_SIZE, LAYOUT } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useColors } from '@/hooks/theme/useColors';

interface ArabicSizeSliderProps {
  size: number;
  /** Every step of a drag, for a sample that follows the finger. */
  onPreview?: (size: number) => void;
  /** The size it was left at. */
  onChange: (size: number) => void;
}

/** A small letter, the slider, a large letter. The Arabic on screen is the readout. */
export function ArabicSizeSlider({ size, onPreview, onChange }: ArabicSizeSliderProps) {
  const colors = useColors();
  const [isSliding, setIsSliding] = useState(false);

  const handleValueChange = (value: number) => {
    onPreview?.(value);
    // A screen reader or a keyboard steps the size without ever sliding, and
    // nothing announces the end of a step.
    if (!isSliding) onChange(value);
  };

  const handleSlidingComplete = (value: number) => {
    setIsSliding(false);
    onChange(value);
  };

  return (
    <View style={styles.row}>
      <ThemedText colorName="textTertiary" style={styles.small}>
        {STRINGS.FONT_SIZE_SAMPLE_LETTER}
      </ThemedText>
      <Slider
        accessibilityLabel={STRINGS.FONT_SIZE}
        accessibilityRole="adjustable"
        accessibilityValue={{
          min: ARABIC_FONT_SIZE.MIN,
          max: ARABIC_FONT_SIZE.MAX,
          now: Math.round(size),
        }}
        style={styles.slider}
        minimumValue={ARABIC_FONT_SIZE.MIN}
        maximumValue={ARABIC_FONT_SIZE.MAX}
        step={ARABIC_FONT_SIZE.STEP}
        value={size}
        onValueChange={handleValueChange}
        onSlidingStart={() => setIsSliding(true)}
        onSlidingComplete={handleSlidingComplete}
        minimumTrackTintColor={colors.tint}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.tint}
      />
      <ThemedText colorName="textTertiary" style={styles.large}>
        {STRINGS.FONT_SIZE_SAMPLE_LETTER}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: LAYOUT.SPACING.SMALL,
  },
  small: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.SMALL,
  },
  large: {
    fontSize: LAYOUT.TYPOGRAPHY.SCALE.XLARGE,
  },
  slider: {
    flex: 1,
    height: LAYOUT.BUTTON.HEIGHT.LARGE - LAYOUT.SPACING.SMALL,
  },
});
