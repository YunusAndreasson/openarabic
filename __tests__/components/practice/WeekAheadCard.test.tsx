/**
 * The practice screen's lead card: the due count the tab badge shows.
 *
 * The card exists so the number a learner follows into the tab is the first one
 * they find there, labelled and standing alone. These tests hold that — a label,
 * a bare numeral, the badge's own spelling at the fetch limit — and that the
 * footer never leaves the card a line short.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { I18nManager } from 'react-native';
import { Canvas } from 'react-native-skia';

import { WeekAheadCard } from '@/components/practice/WeekAheadCard';
import { PRACTICE_DUE_WORDS_LIMIT } from '@/constants/queries';
import { STRINGS } from '@/constants/strings';
import { formatDueCount } from '@/utils/dueCountText';

/**
 * The numeral is hidden from the accessibility tree on purpose — the card's own
 * label reads the whole sentence — so the default queries cannot see it.
 */
const NUMERAL = { includeHiddenElements: true } as const;

/** The disclosure signifier, as the icon mock renders it. */
const CHEVRON = 'chevron-forward';

const renderCard = (props: { dueCount: number; reviewedToday?: number; onPress?: () => void }) =>
  render(<WeekAheadCard forecast={[]} reviewedToday={0} {...props} />);

describe('WeekAheadCard', () => {
  test('puts the first Skia column at the right edge in RTL', async () => {
    const direction = jest.replaceProperty(I18nManager, 'isRTL', true);
    try {
      await renderCard({ dueCount: 23 });
      expect(jest.mocked(Canvas).mock.calls.at(-1)?.[0].style).toMatchObject({
        transform: [{ scaleX: -1 }],
      });
    } finally {
      direction.restore();
    }
  });

  test('shows the due count as a labelled numeral, not inside a sentence', async () => {
    const view = await renderCard({ dueCount: 23 });

    expect(view.getByText(STRINGS.DUE_NOW_LABEL)).toBeTruthy();
    // Exact match: the count is its own text node, so it can be set large.
    expect(view.getByText('23', NUMERAL)).toBeTruthy();
  });

  test('spells a clipped count the way the tab badge does', async () => {
    const view = await renderCard({ dueCount: PRACTICE_DUE_WORDS_LIMIT });

    expect(view.getByText(formatDueCount(PRACTICE_DUE_WORDS_LIMIT), NUMERAL)).toBeTruthy();
    expect(view.queryByText(String(PRACTICE_DUE_WORDS_LIMIT), NUMERAL)).toBeNull();
  });

  describe('footer line', () => {
    test('words due, some reviewed: says how many were reviewed today', async () => {
      const view = await renderCard({ dueCount: 23, reviewedToday: 12 });

      expect(view.getByText('12 words reviewed today')).toBeTruthy();
    });

    test('words due, none reviewed: still holds its line', async () => {
      const view = await renderCard({ dueCount: 23, reviewedToday: 0 });

      expect(view.getByText(STRINGS.TODAY_NOTHING_REVIEWED)).toBeTruthy();
    });

    test('caught up after reviewing: says both', async () => {
      const view = await renderCard({ dueCount: 0, reviewedToday: 12 });

      expect(view.getByText('0', NUMERAL)).toBeTruthy();
      expect(
        view.getByText(`${STRINGS.TODAY_ALL_CAUGHT_UP} · 12 words reviewed today`),
      ).toBeTruthy();
    });

    test('caught up with nothing reviewed: says only that', async () => {
      const view = await renderCard({ dueCount: 0, reviewedToday: 0 });

      expect(view.getByText('0', NUMERAL)).toBeTruthy();
      expect(view.getByText(STRINGS.TODAY_ALL_CAUGHT_UP)).toBeTruthy();
    });

    test('one word reviewed agrees in number', async () => {
      const view = await renderCard({ dueCount: 5, reviewedToday: 1 });

      expect(view.getByText('1 word reviewed today')).toBeTruthy();
    });
  });

  test('the spoken peak is the most any later day adds, never the running backlog', async () => {
    // The bars draw `newlyDue`; the running `dueWords` only ever rises, and its
    // maximum is just the last day. The sentence must describe the drawing.
    const day = (dueWords: number, newlyDue: number) => ({
      date: new Date(),
      dueWords,
      newlyDue,
      totalWords: 30,
    });
    const forecast = [
      day(10, 10),
      day(14, 4),
      day(21, 7),
      day(23, 2),
      day(23, 0),
      day(26, 3),
      day(30, 4),
    ];

    const view = await render(
      <WeekAheadCard forecast={forecast} dueCount={10} reviewedToday={0} onPress={jest.fn()} />,
    );

    expect(
      view.getByLabelText(STRINGS.WEEK_AHEAD_A11Y.replace('{now}', '10').replace('{peak}', '7')),
    ).toBeTruthy();
  });

  test('shows the chevron only when it leads somewhere', async () => {
    expect(
      (await renderCard({ dueCount: 3, onPress: jest.fn() })).getAllByText(CHEVRON),
    ).toHaveLength(1);
    expect((await renderCard({ dueCount: 3 })).queryByText(CHEVRON)).toBeNull();
  });
});
