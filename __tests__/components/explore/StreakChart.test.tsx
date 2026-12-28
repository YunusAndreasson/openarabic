/**
 * The study-streak sheet's calendar: whole weeks of dots, ending today, that
 * need no sentence under them to be read.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';

import { StreakChart } from '@/components/explore/StreakChart';

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

// Two weeks ending Tuesday 22 December 2026.
const DAYS = Array.from({ length: 14 }, (_, index) => ({
  date: new Date(Date.UTC(2026, 11, 9 + index)).toISOString().slice(0, 10),
  hasActivity: index % 2 === 0,
}));

describe('StreakChart', () => {
  test('heads each column with its weekday, today last', async () => {
    const view = await render(<StreakChart dailyActivity={DAYS} />);

    const letters = view.getAllByText(/^[SMTWF]$/).map(node => node.props.children);
    expect(letters).toEqual(['W', 'T', 'F', 'S', 'S', 'M', 'T']);
  });

  test('draws one row a week under the letters, seven days in each', async () => {
    const view = await render(<StreakChart dailyActivity={DAYS} />);

    const rows = view.getByTestId('streak-calendar').children;
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      if (typeof row === 'string') throw new Error('expected a row');
      expect(row.children).toHaveLength(7);
    }
  });

  test('says the count out loud as one sentence', async () => {
    const view = await render(<StreakChart dailyActivity={DAYS} />);

    expect(view.getByLabelText('Practised on 7 of the last 14 days')).toBeTruthy();
  });
});
