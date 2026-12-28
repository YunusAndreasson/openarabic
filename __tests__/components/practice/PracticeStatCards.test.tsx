/**
 * The practice screen's habit row.
 *
 * Two assertions here matter more than the rest, and they are the same rule from
 * both sides.
 *
 * Every tile in this row opens something. They are the same `BaseCard` at the
 * same size in the same row, so a tile that takes a press and does nothing does
 * not read as a static readout — it reads as broken. "Reviews done" was exactly
 * that until it was given a sheet, and it was reported as a bug rather than as a
 * missing feature.
 *
 * And every panel that opens something SAYS so, with the one chevron this app
 * uses for disclosure. Giving the tile a destination fixed half the problem;
 * until the signifier followed, five pressable cards on this screen shared a
 * single chevron between them.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, within } from '@testing-library/react-native';

import { PracticeStatCards } from '@/components/practice/PracticeStatCards';
import { STRINGS } from '@/constants/strings';
import type { MemoryHorizonDistribution } from '@/hooks/vocabulary/useMemoryHorizonDistribution';

const distribution: MemoryHorizonDistribution = {
  bins: [],
  maxBinCount: 0,
  wordsPerDot: 1,
  bands: [],
  medianDays: null,
  medianLabel: '',
  medianFraction: 0,
  practisedCount: 0,
  notStartedCount: 0,
  totalWords: 0,
  hasDistribution: false,
  horizonByRootId: new Map(),
};

/** The disclosure signifier, as the icon mock renders it. */
const CHEVRON = 'chevron-forward';

const handlers = () => ({
  onDuePress: jest.fn(),
  onStreakPress: jest.fn(),
  onMemoryPress: jest.fn(),
  onReviewsPress: jest.fn(),
});

describe('PracticeStatCards order', () => {
  test('the due count comes first — it is the number the tab badge points at', async () => {
    const view = await render(
      <PracticeStatCards distribution={distribution} dueWords={23} {...handlers()} />,
    );

    // Document order of the three labels, read off the rendered tree.
    const tree = JSON.stringify(view.toJSON());
    const due = tree.indexOf(STRINGS.DUE_NOW_LABEL);
    const memory = tree.indexOf(STRINGS.PRACTICE_TYPICAL_WORD_LABEL);
    const streak = tree.indexOf(STRINGS.STREAK_LABEL);

    expect(due).toBeGreaterThan(-1);
    expect(due).toBeLessThan(memory);
    expect(memory).toBeLessThan(streak);
  });
});

describe('PracticeStatCards memory constellation', () => {
  test('a rescaled dot says so on screen, not only to a screen reader', async () => {
    // Past ~20 words in one column each dot stands for several. A unit chart
    // that changes its unit silently overstates every sparse column.
    const view = await render(
      <PracticeStatCards
        distribution={{
          ...distribution,
          wordsPerDot: 4,
          medianLabel: '3 weeks',
          practisedCount: 120,
          hasDistribution: true,
        }}
        {...handlers()}
      />,
    );

    expect(view.getByText(STRINGS.PRACTICE_DOT_KEY.replace('{count}', '4'))).toBeTruthy();
  });

  test('leads with the figure its own rule stands at', async () => {
    const view = await render(
      <PracticeStatCards
        distribution={{ ...distribution, medianLabel: '3 weeks', hasDistribution: true }}
        {...handlers()}
      />,
    );

    expect(view.getByText(STRINGS.PRACTICE_TYPICAL_WORD_LABEL)).toBeTruthy();
    expect(view.getAllByText('3 weeks').length).toBeGreaterThan(0);
    expect(view.getByLabelText(/A typical word holds for 3 weeks/)).toBeTruthy();
  });

  test('one word per dot needs no key', async () => {
    const view = await render(
      <PracticeStatCards
        distribution={{ ...distribution, medianLabel: '3 weeks', hasDistribution: true }}
        {...handlers()}
      />,
    );

    expect(view.queryByText(STRINGS.PRACTICE_DOT_KEY.replace('{count}', '1'))).toBeNull();
  });
});

describe('PracticeStatCards habit row', () => {
  test('every tile in the row opens something — none of them swallows a press', async () => {
    const press = handlers();
    const view = await render(
      <PracticeStatCards
        distribution={distribution}
        currentStreak={9}
        totalReviews={412}
        {...press}
      />,
    );

    await fireEvent.press(view.getByText(STRINGS.STREAK_LABEL));
    expect(press.onStreakPress).toHaveBeenCalled();

    await fireEvent.press(view.getByText(STRINGS.REVIEWS_LABEL));
    expect(press.onReviewsPress).toHaveBeenCalled();
  });

  test('every panel that opens something shows the chevron — and only those', async () => {
    const view = await render(
      <PracticeStatCards
        distribution={distribution}
        currentStreak={9}
        totalReviews={412}
        {...handlers()}
      />,
    );

    // Four pressable panels: the due card, the memory card, and the two habit
    // tiles. One signifier each, no more and no fewer.
    expect(view.getAllByText(CHEVRON)).toHaveLength(4);
  });

  test('the reviews tile shows a measured zero rather than the empty metric', async () => {
    // Unlike the streak beside it, zero reviews is a fact and not a pending
    // read — it sits directly above a "Review N words" button and reads as an
    // invitation.
    // The numeral counts to its value, so it is hidden from a screen reader
    // and read through the tile's own label instead — which also scopes the
    // query: the due card above renders a hidden `0` of its own.
    const view = await render(
      <PracticeStatCards
        distribution={distribution}
        currentStreak={7}
        totalReviews={0}
        {...handlers()}
      />,
    );

    const tile = within(view.getByLabelText(STRINGS.REVIEWS_TILE_A11Y.replace('{count}', '0')));

    expect(tile.getByText(STRINGS.REVIEWS_LABEL)).toBeTruthy();
    expect(tile.getByText('0', { includeHiddenElements: true })).toBeTruthy();
    expect(tile.queryByText(STRINGS.EMPTY_METRIC, { includeHiddenElements: true })).toBeNull();
  });
});
