import { beforeEach, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import { Redirect } from 'expo-router';

import Index from '@/app/index';
import { ROUTE_PATHS } from '@/constants/routes';
import { usePendingReaderSave } from '@/hooks/onboarding/useReaderSave';
import { canResumeReaderSave } from '@/services/readerSave';

const mockDismissTo = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: jest.fn(() => null),
  useFocusEffect: (effect: () => void) => {
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]);
  },
  useRouter: () => ({ dismissTo: mockDismissTo }),
}));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'learner' } }) }));
jest.mock('@/hooks/onboarding/useReaderSave', () => ({ usePendingReaderSave: jest.fn() }));
jest.mock('@/services/readerSave', () => ({ canResumeReaderSave: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
});

test('a launch goes down to the tabs already under it, not to a second set', async () => {
  jest.mocked(usePendingReaderSave).mockReturnValue(undefined);
  const { rerender } = await render(<Index />);
  expect(mockDismissTo).not.toHaveBeenCalled();

  jest.mocked(usePendingReaderSave).mockReturnValue(null);
  await rerender(<Index />);
  expect(mockDismissTo).toHaveBeenCalledTimes(1);
  expect(mockDismissTo).toHaveBeenCalledWith(ROUTE_PATHS.EXPLORE_TAB);
  expect(Redirect).not.toHaveBeenCalled();
});

test('a word waiting to be saved opens its text', async () => {
  jest.mocked(canResumeReaderSave).mockReturnValue(true);
  jest.mocked(usePendingReaderSave).mockReturnValue({
    word: { source: 'article', articleId: 559, sentenceId: 7107 },
  } as unknown as ReturnType<typeof usePendingReaderSave>);
  await render(<Index />);
  expect(jest.mocked(Redirect).mock.calls.at(-1)?.[0].href).toMatchObject({
    pathname: ROUTE_PATHS.ARTICLE,
    params: { id: 559, sentenceId: 7107 },
  });
  expect(mockDismissTo).not.toHaveBeenCalled();
});
