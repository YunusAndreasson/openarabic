/**
 * `columnGeometry` — the one place the bar charts lay their columns out.
 */

import { describe, expect, test } from '@jest/globals';

import { columnGeometry } from '@/utils/barChartPath';

describe('columnGeometry', () => {
  test('fills the width exactly, the gaps included', () => {
    const { barWidth, pitch } = columnGeometry(96, 7, 3);

    expect(barWidth).toBeCloseTo((96 - 6 * 3) / 7);
    expect(pitch).toBeCloseTo(barWidth + 3);
    // The last column ends on the right edge.
    expect(6 * pitch + barWidth).toBeCloseTo(96);
  });

  test('no columns span nothing rather than dividing by zero', () => {
    expect(columnGeometry(100, 0, 2)).toEqual({ barWidth: 0, pitch: 2 });
  });
});
