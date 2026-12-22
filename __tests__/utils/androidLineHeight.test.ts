import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Platform } from 'react-native';

import { androidLineHeight } from '@/utils/androidLineHeight';

/** What Android 14 draws `sp` at on its largest setting, from the platform's table. */
const drawnAtDouble = (sp: number): number => {
  const from = [8, 10, 12, 14, 18, 20, 24, 30, 100];
  const to = [16, 20, 24, 26, 30, 34, 36, 38, 100];
  const i = from.findIndex(stop => sp <= stop);
  const [x0, x1, y0, y1] = [from[i - 1]!, from[i]!, to[i - 1]!, to[i]!];
  return y0 + ((sp - x0) / (x1 - x0)) * (y1 - y0);
};

describe('androidLineHeight', () => {
  const { OS, Version } = Platform;
  const on = (os: string, version: number) =>
    Object.defineProperties(Platform, {
      OS: { value: os, configurable: true },
      Version: { value: version, configurable: true },
    });
  beforeEach(() => void on('android', 35));
  afterEach(() => {
    on(OS, Version as number);
    jest.restoreAllMocks();
  });

  test('keeps the designed ratio at the largest text size', () => {
    // The compact Arabic line: asked for as 38, Android drew it at 1.26.
    expect(drawnAtDouble(38) / drawnAtDouble(24)).toBeLessThan(1.3);
    const lineHeight = androidLineHeight(24, 38, 2);
    expect(drawnAtDouble(lineHeight) / drawnAtDouble(24)).toBeCloseTo(38 / 24, 5);
  });

  test('is continuous between the settings the platform tabulates', () => {
    const below = androidLineHeight(24, 38, 1.499);
    const at = androidLineHeight(24, 38, 1.5);
    expect(Math.abs(at - below)).toBeLessThan(0.1);
    expect(at).toBeGreaterThan(38);
  });

  test('honours a cap on how far the text may grow', () => {
    // Capped at 1, both are drawn at their own size and the ratio already holds.
    expect(androidLineHeight(24, 38, 2, 1)).toBeCloseTo(38, 5);
  });

  test('leaves normal text, older Android and iOS alone', () => {
    expect(androidLineHeight(24, 38, 1)).toBeCloseTo(38, 5);
    on('android', 33);
    expect(androidLineHeight(24, 38, 2)).toBe(38);
    on('ios', 26);
    expect(androidLineHeight(24, 38, 2)).toBe(38);
  });
});
