import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';

import { ReviewButton } from '@/components/practice/ReviewButton';
import { ROUTE_PATHS } from '@/constants/routes';

let mockDue = 0;
let mockSaved = true;

jest.mock('@/hooks/auth', () => ({ useAuth: () => ({ session: { user: { id: 'learner' } } }) }));
jest.mock('@/hooks/vocabulary/useFSRSQueries', () => ({
  useDueWordsCount: () => mockDue,
  useHasStudyWords: () => mockSaved,
}));

describe('Practice action', () => {
  beforeEach(() => {
    mockDue = 0;
    mockSaved = true;
  });

  test('Start opens the due queue', async () => {
    mockDue = 3;
    const view = await render(<ReviewButton />);
    await fireEvent.press(await view.findByLabelText('Start'));
    expect(router.push).toHaveBeenCalledWith(ROUTE_PATHS.REVIEW);
  });

  test('caught up, the way to more words is offered instead', async () => {
    const view = await render(<ReviewButton />);
    await fireEvent.press(await view.findByLabelText('Browse articles'));
    expect(router.navigate).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
  });

  test('no saved words leaves the empty state in charge', async () => {
    mockSaved = false;
    const view = await render(<ReviewButton />);
    expect(view.toJSON()).toBeNull();
  });
});
