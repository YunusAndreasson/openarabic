import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';

import { rootId } from '@/__tests__/helpers/ids';
import { PracticeEmptyState } from '@/components/practice/PracticeEmptyState';
import { ReviewButton } from '@/components/practice/ReviewButton';
import { ROUTE_PATHS } from '@/constants/routes';
import { getSingleWordReviewRoute } from '@/utils/routeBuilders';

let mockDue = 0;
let mockSaved = true;
const mockResume = jest.fn<() => Promise<{ step: string; word: { rootId: number } } | undefined>>();

jest.mock('@/hooks/auth', () => ({ useAuth: () => ({ session: { user: { id: 'learner' } } }) }));
jest.mock('@/hooks/vocabulary/useFSRSQueries', () => ({
  useDueWordsCount: () => mockDue,
  useHasStudyWords: () => mockSaved,
}));
jest.mock('@/hooks/practice/useAddCommonWords', () => ({
  useAddCommonWords: () => ({ addWords: () => undefined, isLoading: false, hasWordsAvailable: true }),
}));
let mockKnown: { review: undefined } | undefined;
jest.mock('@/services/firstReview', () => ({
  peekFirstReview: () => mockKnown,
  resumeFirstReview: () => mockResume(),
}));

describe('Practice action', () => {
  beforeEach(() => {
    mockDue = 0;
    mockSaved = true;
    mockKnown = undefined;
    mockResume.mockResolvedValue(undefined);
  });

  test('Start opens the due queue', async () => {
    mockDue = 3;
    const view = await render(<ReviewButton />);
    await fireEvent.press(await view.findByLabelText('Start'));
    expect(router.push).toHaveBeenCalledWith(ROUTE_PATHS.REVIEW);
  });

  test('Start is there from the first frame once the preloader has looked', async () => {
    mockDue = 3;
    mockKnown = { review: undefined };
    mockResume.mockReturnValue(new Promise(() => undefined));
    const view = await render(<ReviewButton />);
    expect(view.getByLabelText('Start')).toBeTruthy();
  });

  test('Continue resumes the unfinished first word even with no other words due', async () => {
    mockResume.mockResolvedValue({ step: 'answer', word: { rootId: 42 } });
    const view = await render(<ReviewButton />);
    await fireEvent.press(await view.findByLabelText('Continue'));
    expect(router.push).toHaveBeenCalledWith(getSingleWordReviewRoute(rootId(42)));
  });

  test('a completed first review leaves Browse articles available when caught up', async () => {
    mockResume.mockResolvedValue({ step: 'complete', word: { rootId: 42 } });
    const view = await render(<ReviewButton />);
    await fireEvent.press(await view.findByLabelText('Browse articles'));
    expect(router.navigate).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
  });

  test('no saved words leaves the empty state in charge', async () => {
    mockSaved = false;
    const view = await render(<ReviewButton />);
    expect(view.toJSON()).toBeNull();
  });

  test('the empty state still offers to continue an unfinished first review', async () => {
    mockSaved = false;
    mockResume.mockResolvedValue({ step: 'answer', word: { rootId: 42 } });
    const view = await render(<PracticeEmptyState />);
    expect(await view.findByLabelText('Continue')).toBeTruthy();
  });
});
