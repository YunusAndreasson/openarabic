import { beforeEach, expect, jest, test } from '@jest/globals';
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import PracticeScreen from '@/app/(tabs)/practice/index';
import type { StudyWord } from '@/types/vocabulary.types';

interface Words {
  allWords?: StudyWord[];
  dueWords?: StudyWord[];
  loadError: string | null;
  isLoading: boolean;
  isFetching: boolean;
}
const mockWords = jest.fn<() => Words>();
const mockCards = jest.fn<(props: { totalReviews: number }) => null>(() => null);
const mockState = jest.fn<(props: { isLoading: boolean; isEmpty: boolean }) => void>();

jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => ({}),
}));
jest.mock('@/components/auth/PracticeGate', () => ({ PracticeGate: () => null }));
jest.mock('@/components/common/ScreenStateHandler', () => ({
  ScreenStateHandler: (props: { children: ReactNode; isLoading: boolean; isEmpty: boolean }) => {
    mockState(props);
    return props.isLoading || props.isEmpty ? null : props.children;
  },
}));
jest.mock('@/components/practice', () => ({
  PracticeEmptyState: () => null,
  PracticeStatCards: (props: { totalReviews: number }) => mockCards(props),
}));
jest.mock('@/components/practice/FirstReviewReceipt', () => ({ FirstReviewReceipt: () => null }));
jest.mock('@/components/practice/ReviewButton', () => ({ ReviewButton: () => null }));
jest.mock('@/components/practice/ReviewReminderPanel', () => ({ ReviewReminderPanel: () => null }));
jest.mock('@/components/providers', () => ({
  useVoiceGrading: () => ({ acquireEngine: jest.fn(), offerHotwordGlosses: jest.fn() }),
}));
jest.mock('@/hooks/app/useAppPreloader', () => ({
  useAppPreloader: () => ({ prefetchVocabularyData: jest.fn() }),
}));
jest.mock('@/hooks/audio/useMiniPlayerClearance', () => ({ useMiniPlayerClearance: () => 0 }));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'learner' } }) }));
jest.mock('@/hooks/practice/useStudyStreak', () => ({ useStudyStreak: () => ({ streak: null }) }));
jest.mock('@/hooks/ui/useTabBarAutoHide', () => ({ useTabBarAutoHide: () => ({}) }));
jest.mock('@/hooks/vocabulary/useFSRSQueries', () => ({
  useFSRSQueries: () => mockWords(),
  usePracticeClock: () => 0,
}));
jest.mock('@/store/hooks', () => ({ useAppSelectorShallow: () => false }));

const word = { id: 1, fsrs_reps: 12, fsrs_state: 2 } as unknown as StudyWord;
const settled = { loadError: null, isLoading: false, isFetching: false };

beforeEach(() => {
  jest.clearAllMocks();
});

test('waits for the full list when a dropped connection has paused it', async () => {
  // Paused, not fetching: React Query says neither loading nor failed.
  mockWords.mockReturnValue({ ...settled, dueWords: [word], allWords: undefined });
  await render(<PracticeScreen />);

  expect(mockState).toHaveBeenLastCalledWith(expect.objectContaining({ isLoading: true }));
  expect(mockCards).not.toHaveBeenCalled();
});

test('shows the figures once the list is there, also while it refreshes', async () => {
  mockWords.mockReturnValue({
    ...settled,
    isLoading: true,
    isFetching: true,
    dueWords: [word],
    allWords: [word],
  });
  await render(<PracticeScreen />);

  expect(mockCards).toHaveBeenCalledWith(expect.objectContaining({ totalReviews: 12 }));
});

test('an account with no words gets the empty state, not a spinner', async () => {
  mockWords.mockReturnValue({ ...settled, dueWords: [], allWords: [] });
  await render(<PracticeScreen />);

  expect(mockState).toHaveBeenLastCalledWith(
    expect.objectContaining({ isLoading: false, isEmpty: true }),
  );
});
