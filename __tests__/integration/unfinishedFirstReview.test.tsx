/**
 * Build 285 had a guided first review and kept its progress on the phone. The
 * review is gone. A phone that updates with one half done opens as usual, finds
 * the word in Practice, and loses the leftovers.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, expect, jest, test } from '@jest/globals';
import * as Sentry from '@sentry/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { rootId } from '@/__tests__/helpers/ids';
import { mockReviewStorage } from '@/__tests__/helpers/reviewStorage';
import PracticeScreen from '@/app/(tabs)/practice/index';
import { ROUTE_PATHS } from '@/constants/routes';
import { scopedKey, STORAGE_KEYS } from '@/constants/storageKeys';
import { useAppPreloader } from '@/hooks/app/useAppPreloader';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';

const mockUser = { id: 'learner' };
const mockCards = jest.fn<(props: { dueWords: number }) => void>();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/hooks/auth', () => ({ useAuth: () => ({ session: { user: mockUser } }) }));
jest.mock('@/services/articles', () => ({ articlesService: { getArticles: async () => [] } }));
jest.mock('@/services/readingProgress', () => ({
  ReadingProgressService: { getBulkProgress: async () => [] },
}));
jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: { getFSRSWords: jest.fn() },
}));
jest.mock('@/utils/runWhenIdle', () => ({ runWhenIdle: jest.fn() }));
jest.mock('@/components/auth/PracticeGate', () => ({ PracticeGate: () => null }));
jest.mock('@/components/common/ScreenStateHandler', () => ({
  ScreenStateHandler: (props: { children: ReactNode; isLoading: boolean; isEmpty: boolean }) =>
    props.isLoading || props.isEmpty ? null : props.children,
}));
jest.mock('@/components/practice', () => ({
  PracticeEmptyState: () => null,
  PracticeStatCards: (props: { action: ReactNode; dueWords: number }) => {
    mockCards(props);
    return props.action;
  },
}));
jest.mock('@/components/providers', () => ({
  useVoiceGrading: () => ({ acquireEngine: jest.fn(), offerHotwordGlosses: jest.fn() }),
}));
jest.mock('@/hooks/audio/useMiniPlayerClearance', () => ({ useMiniPlayerClearance: () => 0 }));
jest.mock('@/hooks/practice/useStudyStreak', () => ({ useStudyStreak: () => ({ streak: null }) }));
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);
jest.mock('@/hooks/ui/useTabBarAutoHide', () => ({ useTabBarAutoHide: () => ({}) }));
jest.mock('@/store/hooks', () => ({ useAppSelectorShallow: () => false }));

const word = createTestWord({ root_id: rootId(18276), fsrs_state: 0 });
const reviews = scopedKey(STORAGE_KEYS.FIRST_REVIEWS, mockUser.id);
const offer = scopedKey(STORAGE_KEYS.REVIEW_REMINDER_DETAIL, mockUser.id);

// A grade was chosen and never confirmed, the furthest an unfinished one got.
const unfinished = JSON.stringify([
  {
    id: 'save-1',
    owner: mockUser.id,
    word: {
      source: 'first_run_reader',
      articleId: 559,
      occurrenceId: 59291,
      rootId: 18276,
      form: 'كَنْزٍ',
      gloss: 'a treasure',
    },
    version: 3,
    step: 'writing',
    card: {
      row: word,
      revision: null,
      letters: 'كَنْز',
      meaning: 'treasure',
      sentence: 'كَأَنِّي وَقَعَ عَلَى كَنْزٍ',
      translation: 'as if I had come upon a treasure',
    },
    attempt: { id: 'attempt-1', grade: 'known', update: { fsrs_reps: 1 } },
  },
]);

function App() {
  const { isLoaded, preloadAppData } = useAppPreloader();
  useEffect(() => void preloadAppData(), [preloadAppData]);
  return isLoaded ? <PracticeScreen /> : null;
}
const openApp = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}
    >
      <App />
    </QueryClientProvider>,
  );

beforeEach(async () => {
  mockReviewStorage();
  jest.mocked(AsyncStorage.multiRemove).mockImplementation(async keys => {
    for (const key of keys) await AsyncStorage.removeItem(key);
  });
  jest.mocked(studyWordsFSRSService.getFSRSWords).mockResolvedValue([word]);
  await AsyncStorage.setItem(offer, JSON.stringify({ firstReviewId: 'save-1' }));
});

test.each([
  ['a first review left half done', unfinished],
  ['one the phone could only half write', unfinished.slice(0, 200)],
])(
  'with %s, the app opens, the word is due in Practice and the leftovers are gone',
  async (_, row) => {
    await AsyncStorage.setItem(reviews, row);
    const view = await openApp();

    await fireEvent.press(await view.findByLabelText('Start'));
    expect(router.push).toHaveBeenCalledWith(ROUTE_PATHS.REVIEW);
    expect(mockCards).toHaveBeenLastCalledWith(expect.objectContaining({ dueWords: 1 }));
    await waitFor(() => expect(AsyncStorage.removeItem).toHaveBeenCalledWith(offer));
    expect(await AsyncStorage.getItem(reviews)).toBeNull();
    expect(await AsyncStorage.getItem(offer)).toBeNull();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  },
);

test('storage that refuses the clean-up does not hold the app up', async () => {
  await AsyncStorage.setItem(reviews, unfinished);
  jest.mocked(AsyncStorage.multiRemove).mockRejectedValue(new Error('disk full'));
  const view = await openApp();

  expect(await view.findByLabelText('Start')).toBeTruthy();
  expect(Sentry.captureException).not.toHaveBeenCalled();
});
