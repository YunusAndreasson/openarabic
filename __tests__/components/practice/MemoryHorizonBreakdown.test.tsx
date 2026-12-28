/**
 * The sheet under the memory card: each band named by its span, and the count
 * the card used to lead with.
 */

import { expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { State } from 'ts-fsrs';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { rootId } from '@/__tests__/helpers/ids';
import { MemoryHorizonBreakdown } from '@/components/practice/MemoryHorizonBreakdown';
import { STRINGS } from '@/constants/strings';

jest.mock('@/utils/sheetNavigation', () => ({ dismissSheetThenNavigate: jest.fn() }));
jest.mock('@/hooks/app/useFocusedLocalClock', () => ({ useFocusedLocalClock: () => Date.now() }));

const practised = (id: number, fsrs_stability: number) =>
  createTestWord({
    root_id: rootId(id),
    fsrs_state: State.Review,
    fsrs_reps: 3,
    fsrs_stability,
    fsrs_last_review: new Date().toISOString(),
  });

test('names each band by its span and marks the typical one', async () => {
  const view = await render(
    <MemoryHorizonBreakdown studyWords={[practised(1, 14), practised(2, 15), practised(3, 60)]} />,
  );

  for (const label of ['Under a week', 'A week to a month', 'A month to a year', 'Over a year']) {
    expect(view.getByText(label)).toBeTruthy();
  }
  expect(view.getByText(STRINGS.MEMORY_HORIZON_TYPICAL_TAG)).toBeTruthy();
  expect(
    view.getByLabelText('A week to a month, 2 words, typical. Opens them in your dictionary.'),
  ).toBeTruthy();
  expect(view.getByLabelText('Under a week, no words.')).toBeTruthy();
  expect(view.getByText(STRINGS.MEMORY_METRIC_RECALL_NOW)).toBeTruthy();
});

test('counts nothing as recalled before the first review', async () => {
  const view = await render(<MemoryHorizonBreakdown studyWords={[]} />);

  expect(view.queryByText(STRINGS.MEMORY_METRIC_RECALL_NOW)).toBeNull();
  expect(view.getByText(STRINGS.MEMORY_HORIZON_EMPTY)).toBeTruthy();
});
