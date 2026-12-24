import { describe, expect, test } from '@jest/globals';

import { MIN_TOUCH_TARGET } from '@/constants/layout';
import type { ThemeColors } from '@/types/ui/theme.types';
import {
  topicColumnCount,
  fitsPracticePair,
  exploreRailBasis,
  createAndroidRipple,
} from '@/utils/layoutUtils';

describe('createAndroidRipple', () => {
  const mockColors: ThemeColors = {
    navigationRipple: 'rgba(0, 0, 0, 0.1)',
  } as ThemeColors;

  test('should create small ripple', () => {
    const result = createAndroidRipple(mockColors, 'small');
    expect(result).toEqual({
      color: 'rgba(0, 0, 0, 0.1)',
      radius: MIN_TOUCH_TARGET.SMALL / 2,
      foreground: false,
    });
  });

  test('should create medium ripple', () => {
    const result = createAndroidRipple(mockColors, 'medium');
    expect(result).toEqual({
      color: 'rgba(0, 0, 0, 0.1)',
      radius: MIN_TOUCH_TARGET.MEDIUM / 2,
      foreground: false,
    });
  });

  test('should create large ripple', () => {
    const result = createAndroidRipple(mockColors, 'large');
    expect(result).toEqual({
      color: 'rgba(0, 0, 0, 0.1)',
      radius: MIN_TOUCH_TARGET.LARGE / 2,
      foreground: false,
    });
  });

  test('should default to medium ripple', () => {
    const result = createAndroidRipple(mockColors);
    expect(result).toEqual({
      color: 'rgba(0, 0, 0, 0.1)',
      radius: MIN_TOUCH_TARGET.MEDIUM / 2,
      foreground: false,
    });
  });

  test('should use theme color from colors object', () => {
    const customColors: ThemeColors = {
      navigationRipple: 'rgba(255, 0, 0, 0.2)',
    } as ThemeColors;
    const result = createAndroidRipple(customColors, 'small');
    expect(result.color).toBe('rgba(255, 0, 0, 0.2)');
  });
});

describe('window and text size', () => {
  test('an unfolded window gains columns and larger text gives them back', () => {
    expect(topicColumnCount(390, 1)).toBe(1);
    expect(topicColumnCount(390, 2)).toBe(1);
    expect(topicColumnCount(840, 1)).toBe(2);
    expect(topicColumnCount(840, 2)).toBe(1);
    expect(fitsPracticePair(390, 1)).toBe(false);
    expect(fitsPracticePair(840, 1)).toBe(true);
    expect(fitsPracticePair(840, 2)).toBe(false);
    expect(exploreRailBasis(390)).toBe(390);
    expect(exploreRailBasis(840)).toBeLessThan(840);
  });
});
