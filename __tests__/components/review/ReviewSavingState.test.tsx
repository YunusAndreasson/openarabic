import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, render } from '@testing-library/react-native';

import { ReviewSavingState } from '@/components/review/ReviewSavingState';
import { TIMING_CONSTANTS } from '@/constants/animation';
import { STRINGS } from '@/constants/strings';

describe('ReviewSavingState', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test('stays quiet through an ordinary save, then says it is saving', async () => {
    const { queryByText } = await render(<ReviewSavingState failed={false} onDone={jest.fn()} />);
    await act(async () => {
      jest.advanceTimersByTime(TIMING_CONSTANTS.REVIEW_SAVING_NOTICE_DELAY - 1);
    });
    expect(queryByText(STRINGS.REVIEW_SAVING)).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(queryByText(STRINGS.REVIEW_SAVING)).toBeTruthy();
    expect(queryByText(STRINGS.REVIEW_SAVING_DETAIL)).toBeTruthy();
    expect(queryByText(STRINGS.DONE)).toBeTruthy();
  });

  test('reports a failed save at once', async () => {
    const { queryByText } = await render(<ReviewSavingState failed onDone={jest.fn()} />);
    expect(queryByText(STRINGS.REVIEW_UNSAVED)).toBeTruthy();
    expect(queryByText(STRINGS.REVIEW_UNSAVED_DETAIL)).toBeTruthy();
  });
});
