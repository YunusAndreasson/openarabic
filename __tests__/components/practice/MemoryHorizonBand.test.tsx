/**
 * The memory constellation moves its dots when a session changes the field, and
 * that is all it does. It used to tick a haptic for every landing dot and close
 * on a commit beat — feedback on a stats screen for no decision the learner
 * made, right after a session whose every card had already been felt. These
 * tests hold that the travel, the regrow and the plain re-render stay silent.
 */
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { render, waitFor } from '@testing-library/react-native';
import { I18nManager, StyleSheet } from 'react-native';
import { Atlas, Canvas } from 'react-native-skia';

import { rootId } from '@/__tests__/helpers/ids';
import { MemoryHorizonBand } from '@/components/practice/charts/MemoryHorizonBand';
import { commitFeedback, lightFeedback, selectionFeedback, successFeedback } from '@/utils/haptics';
import { BIN_COUNT, getHorizonBinIndex } from '@/utils/horizonBandPath';

jest.mock('@/utils/haptics', () => ({
  commitFeedback: jest.fn(),
  lightFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  successFeedback: jest.fn(),
}));

function field(days: number | null) {
  const horizonByRootId = new Map(
    days === null ? [] : [1, 2, 3].map(id => [rootId(id), days] as const),
  );
  const bins = new Array<number>(BIN_COUNT).fill(0);
  if (days !== null) bins[getHorizonBinIndex(days)] = horizonByRootId.size;
  return {
    bins,
    horizonByRootId,
    wordsPerDot: 1,
    medianFraction: 0,
    medianLabel: '',
    hasDistribution: horizonByRootId.size > 0,
  };
}

const expectSilence = () => {
  expect(commitFeedback).not.toHaveBeenCalled();
  expect(lightFeedback).not.toHaveBeenCalled();
  expect(selectionFeedback).not.toHaveBeenCalled();
  expect(successFeedback).not.toHaveBeenCalled();
};

beforeEach(() => {
  jest.clearAllMocks();
});

test('anchors labels to the RTL start and mirrors the full Skia plot', async () => {
  const direction = jest.replaceProperty(I18nManager, 'isRTL', true);
  try {
    const view = await render(<MemoryHorizonBand {...field(7)} />);

    expect(StyleSheet.flatten(view.getByText('Days').props.style)).toMatchObject({
      start: expect.any(Number),
    });
    expect(StyleSheet.flatten(jest.mocked(Canvas).mock.calls.at(-1)?.[0].style)).toMatchObject({
      transform: [{ scaleX: -1 }],
    });
  } finally {
    direction.restore();
  }
});

describe('the dot sprite', () => {
  // `useTexture` baked it into a GPU surface on the UI runtime, which threw
  // where Skia found no GPU adapter (OPENARABIC-T7).
  test('is a raster image baked on the JS thread', async () => {
    await render(<MemoryHorizonBand {...field(1)} />);

    await waitFor(() => {
      expect(jest.mocked(Atlas).mock.calls.at(-1)?.[0].image).toMatchObject({
        kind: 'raster image',
      });
    });
  });
});

describe('constellation stays silent', () => {
  test('dots travelling to new horizons fire no haptics', async () => {
    const view = await render(<MemoryHorizonBand {...field(1)} />);
    await view.rerender(<MemoryHorizonBand {...field(30)} />);

    expectSilence();
  });

  test('a field regrown out of an empty axis fires no haptics', async () => {
    const view = await render(<MemoryHorizonBand {...field(null)} />);
    await view.rerender(<MemoryHorizonBand {...field(30)} />);

    expectSilence();
  });
});
