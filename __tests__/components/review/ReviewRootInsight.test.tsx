import { describe, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';

import { ReviewRootInsight } from '@/components/review/ReviewRootInsight';
import { STRINGS } from '@/constants/strings';

jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/components/ui', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Icon: () => React.createElement(View, { testID: 'icon' }) };
});

describe('ReviewRootInsight', () => {
  test('presents the complete English root story as the recovery lesson', async () => {
    const explanation =
      'Qalb is the ordinary word for the heart, and the same root carries the idea of turning or changing.';
    const { getByText, getByLabelText, getByTestId } = await render(
      <ReviewRootInsight explanation={explanation} />,
    );

    expect(getByTestId('review-root-insight')).toBeTruthy();
    expect(getByText(STRINGS.REVIEW_ROOT_INSIGHT_TITLE)).toBeTruthy();
    expect(getByText(explanation, { exact: false })).toBeTruthy();
    expect(getByLabelText(`${STRINGS.REVIEW_ROOT_INSIGHT_TITLE}. ${explanation}`)).toBeTruthy();
  });

  // A paragraph that opened with Arabic ran right to left and scrambled its English.
  test('keeps a story that opens with an Arabic word running left to right', async () => {
    const { getByText } = await render(
      <ReviewRootInsight explanation="فَم is a worn-down form of the older word." />,
    );
    const paragraph = getByText(/is a worn-down form/);
    expect(paragraph.children[0]).toBe('\u200E');
  });

  // A plain caption and the paragraph: no sparkles eyebrow, and no tinted
  // alpha box (which collapses to grey on the dark card).
  test('carries no glyph and paints no surface of its own', async () => {
    const { getByTestId, queryByTestId } = await render(<ReviewRootInsight explanation="Qalb." />);

    expect(queryByTestId('icon')).toBeNull();
    expect(JSON.stringify(getByTestId('review-root-insight').props.style)).not.toContain(
      'backgroundColor',
    );
  });
});
