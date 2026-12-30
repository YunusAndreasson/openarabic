/**
 * useStudyWordMutations Hook Tests
 *
 * Tests study word mutation logic including add/remove with FSRS validation.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { Provider } from 'react-redux';

import { setupTestStore } from '@/__tests__/helpers/testStore';
import { createTestQueryClient } from '@/__tests__/helpers/testUtils';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { useStudyWordMutations } from '@/hooks/articles/useStudyWordMutations';
import { analytics } from '@/services/analytics';
import { REFUSAL_TOAST_DURATION } from '@/constants/animation';
import { STRINGS } from '@/constants/strings';
import type { RootId } from '@/types/branded.types';
import { ToastType } from '@/types/enums';
import { handleError } from '@/utils/errorHandling';
import { warningFeedback, errorFeedback } from '@/utils/haptics';
import { rootId } from '@/__tests__/helpers/ids';

// Mock modules at top level
const mockShowToast = jest.fn();
const mockRouterReplace = jest.fn();
const mockSignedInUserId = jest.fn(async (..._args: unknown[]) => 'test-user-id');
const mockToggleFSRSStudyRoot = jest.fn(async (..._args: unknown[]) => true);
const mockCanAddWord = jest.fn(async (..._args: unknown[]) => true);
const mockIncrementDailyWordCount = jest.fn(async (..._args: unknown[]) => true);
const mockDecrementDailyWordCount = jest.fn(async (..._args: unknown[]) => undefined);
const mockDecrementIfAddedToday = jest.fn(async (..._args: unknown[]) => undefined);
const mockGetEffectiveLimitInfo = jest.fn(async (..._args: unknown[]) => ({
  effective: 10,
  status: 'full',
}));
const mockErrorFeedback = jest.fn();

jest.mock('@/components/providers', () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

jest.mock('expo-router', () => ({
  router: {
    replace: mockRouterReplace,
  },
}));

jest.mock('@/services/supabase', () => ({
  signedInUserId: () => mockSignedInUserId(),
}));

jest.mock('@/services/readerSaveRpc', () => ({
  writeReaderIntent: async () => {
    throw new Error('acknowledgement lost');
  },
}));
jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: {
    setFSRSStudyRoot: async (...args: unknown[]) => ({
      inStudyList: await mockToggleFSRSStudyRoot(...args),
      changed: true,
    }),
  },
}));

jest.mock('@/hooks/vocabulary', () => ({
  useDailyWordLimit: () => ({
    canAddWord: mockCanAddWord,
    incrementDailyWordCount: mockIncrementDailyWordCount,
    decrementDailyWordCount: mockDecrementDailyWordCount,
    decrementIfAddedToday: mockDecrementIfAddedToday,
    getEffectiveLimitInfo: mockGetEffectiveLimitInfo,
  }),
}));

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  warningFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
}));

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn() },
}));

describe('useStudyWordMutations', () => {
  let queryClient: QueryClient;
  let mockStore: ReturnType<typeof setupTestStore>;

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = createTestQueryClient();
    mockStore = setupTestStore();

    // Default mock implementations
    mockCanAddWord.mockResolvedValue(true);
    mockIncrementDailyWordCount.mockResolvedValue(true);
    mockDecrementDailyWordCount.mockResolvedValue(undefined);
    mockDecrementIfAddedToday.mockResolvedValue(undefined);
    mockGetEffectiveLimitInfo.mockResolvedValue({ effective: 10, status: 'full' });
    mockSignedInUserId.mockResolvedValue('test-user-id');
    mockToggleFSRSStudyRoot.mockResolvedValue(true);
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={mockStore}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </Provider>
  );

  describe('Initialization', () => {
    test('returns expected interface', async () => {
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      expect(typeof result.current.handleRootPress).toBe('function');
    });
  });

  describe('handleRootPress', () => {
    test('a reduced limit names the actual allowance', async () => {
      mockCanAddWord.mockResolvedValue(false);
      mockGetEffectiveLimitInfo.mockResolvedValue({ effective: 5, status: 'reduced' });
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });
      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'add');
      });
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('5 words'),
        REFUSAL_TOAST_DURATION,
        ToastType.IMPORTANT,
        expect.objectContaining({ label: STRINGS.SETTINGS }),
      );
    });

    test('a pending add is immediately due', async () => {
      const key = ['fsrs-words', 'test-user-id'];
      queryClient.setQueryData(key, []);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });
      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'add');
      });
      expect(queryClient.getQueryData(key)).toMatchObject([
        { fsrs_state: 0, fsrs_reps: 0, fsrs_due: expect.any(String) },
      ]);
    });

    test('checks authentication first', async () => {
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      expect(mockSignedInUserId).toHaveBeenCalled();
    });

    test('returns undefined and shows toast when not authenticated', async () => {
      mockSignedInUserId.mockRejectedValue(new Error('Not authenticated'));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let returned: boolean | undefined;
      await act(async () => {
        returned = await result.current.handleRootPress(1 as RootId);
      });

      expect(returned).toBeUndefined();
      expect(mockShowToast).toHaveBeenCalled();
      // The Stack.Protected guards own auth navigation; a redirect here bounced to Explore.
      expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    test('allows removing existing word regardless of daily limit', async () => {
      // Set up query data to show word exists using correct query key format
      // The hook uses fsrsQueries.all(userId).queryKey which is ['fsrs-words', userId]
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);
      mockCanAddWord.mockResolvedValue(false);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      // For removal, canAddWord should not block
      // The mutation should proceed
      expect(mockToggleFSRSStudyRoot).toHaveBeenCalled();
    });

    test('returns result from mutation on success', async () => {
      mockToggleFSRSStudyRoot.mockResolvedValue(true);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let returned: boolean | undefined;
      await act(async () => {
        returned = await result.current.handleRootPress(1 as RootId);
      });

      expect(returned).toBeTruthy();
    });

    test('increments daily count only for add operations', async () => {
      // Word doesn't exist - this is an add
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      expect(mockIncrementDailyWordCount).toHaveBeenCalled();
    });

    test('does not increment daily count for remove operations', async () => {
      // Word exists - this is a remove
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      // For removal, incrementDailyWordCount should not be called
      expect(mockIncrementDailyWordCount).not.toHaveBeenCalled();
    });

    test('the missing RPC fallback refunds an ambiguous journalled add', async () => {
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('committed but lost acknowledgement'));
      const { result } = await renderHook(
        () => useStudyWordMutations(undefined, { journaled: true }),
        {
          wrapper,
        },
      );
      await act(async () => {
        await result.current.handleRootPress(rootId(7), 'add', {
          expectedOwner: 'test-user-id',
          attribution: { sheet_id: 'same-journal', platform: 'ios', provider: 'signed_in' },
        });
      });
      expect(mockIncrementDailyWordCount).toHaveBeenCalledWith('same-journal');
      expect(mockDecrementDailyWordCount).toHaveBeenCalledWith('same-journal');
    });

    test('keeps the guided reservation when an already committed write loses its acknowledgement', async () => {
      // Both transports see a lost response if the client uses the legacy write.
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('acknowledgement lost'));
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });
      await act(async () => {
        await result.current.handleRootPress(rootId(7), 'add', {
          readerIntent: 'intent',
          attribution: { sheet_id: 'intent', platform: 'ios', provider: 'email_code' },
        });
      });
      expect(mockIncrementDailyWordCount).toHaveBeenCalledWith('intent');
      expect(mockDecrementDailyWordCount).not.toHaveBeenCalled();
    });
    test('releases the reserved daily slot when an add fails', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('network failure'));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'add');
      });

      expect(mockIncrementDailyWordCount).toHaveBeenCalledTimes(1);
      expect(mockDecrementDailyWordCount).toHaveBeenCalledTimes(1);
    });

    test('does not release daily quota when a remove fails', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('network failure'));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'remove');
      });

      expect(mockDecrementDailyWordCount).not.toHaveBeenCalled();
    });

    // Regression: a failed toggle used to be reported twice — once by the
    // mutation's own onError (toast + Sentry + analytics), and a second time
    // by handleRootPress re-throwing into its own outer catch, which called
    // handleError again for the SAME single failure (a duplicate raw-message
    // toast stacked on top of the friendly one, plus a duplicate Sentry
    // capture). handleError must now fire exactly once per failure.
    test('reports a failed toggle exactly once, not twice', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('network failure'));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'add');
      });

      expect(jest.mocked(handleError)).toHaveBeenCalledTimes(1);
    });

    // Regression: a same-day add-then-remove should net to zero words spent
    // against today's cap. onSuccess must look up the removed word's
    // created_at from the pre-mutation snapshot and hand it to
    // decrementIfAddedToday (which itself owns the "was this today" check).
    test("passes the removed word's created_at to decrementIfAddedToday on a successful remove", async () => {
      const createdAt = '2026-08-01T10:00:00.000Z';
      queryClient.setQueryData(
        ['fsrs-words', 'test-user-id'],
        [{ root_id: 1, created_at: createdAt }],
      );
      // The server confirms the word is no longer in the study list.
      mockToggleFSRSStudyRoot.mockResolvedValue(false);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'remove');
      });

      await waitFor(() => {
        expect(mockDecrementIfAddedToday).toHaveBeenCalledWith(createdAt);
      });
    });

    test('refunds a word removed before its add was refetched', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      // Save, then remove at once — the optimistic entry is still in the cache.
      mockToggleFSRSStudyRoot.mockResolvedValueOnce(true);
      await act(async () => {
        await result.current.handleRootPress(3 as RootId, 'add');
      });
      mockToggleFSRSStudyRoot.mockResolvedValueOnce(false);
      await act(async () => {
        await result.current.handleRootPress(3 as RootId, 'remove');
      });

      // The optimistic entry carried no created_at, so the same-day refund
      // could not tell it was added today and the slot stayed spent.
      await waitFor(() => {
        expect(mockDecrementIfAddedToday).toHaveBeenCalledWith(expect.any(String));
      });
    });

    test('does not call decrementIfAddedToday on a successful add', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      mockToggleFSRSStudyRoot.mockResolvedValue(true);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(2 as RootId, 'add');
      });

      await waitFor(() => {
        expect(mockIncrementDailyWordCount).toHaveBeenCalled();
      });
      expect(mockDecrementIfAddedToday).not.toHaveBeenCalled();
    });

    test('releases daily quota when an explicit add is already present on the server', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      const setSpy = jest
        .spyOn(require('@/services/studyWordsFSRS').studyWordsFSRSService, 'setFSRSStudyRoot')
        .mockResolvedValueOnce({ inStudyList: true, changed: false });

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'add');
      });

      expect(setSpy).toHaveBeenCalled();
      expect(mockDecrementDailyWordCount).toHaveBeenCalledTimes(1);
    });
  });

  describe('due-backlog gate', () => {
    const dueKey = ['fsrs-words', 'test-user-id', 'due'];
    const twentyDue = Array.from({ length: 20 }, (_, i) => ({ root_id: i + 1 }));

    test('blocks adding via handleRootPress when the due backlog is at the threshold', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, twentyDue);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let returned: boolean | undefined;
      await act(async () => {
        returned = await result.current.handleRootPress(999 as RootId, 'add');
      });

      expect(returned).toBeUndefined();
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.stringContaining('20'),
        REFUSAL_TOAST_DURATION,
        ToastType.IMPORTANT,
        expect.objectContaining({ label: STRINGS.REVIEW }),
      );
      expect(mockToggleFSRSStudyRoot).not.toHaveBeenCalled();
    });

    // A refusal used to be silent here and neutral-coloured in the toast, so it
    // was indistinguishable from the save having worked.
    test('announces a backlog refusal with a warning haptic, not an error one', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, twentyDue);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(999 as RootId, 'add');
      });

      expect(warningFeedback).toHaveBeenCalledTimes(1);
      expect(errorFeedback).not.toHaveBeenCalled();
    });

    test('does not signal onAllowed for a refused add', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, twentyDue);

      const onAllowed = jest.fn();
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(999 as RootId, 'add', { onAllowed });
      });

      // The caller dismisses UI on this signal, so a refused add must never fire it.
      expect(onAllowed).not.toHaveBeenCalled();
      expect(mockToggleFSRSStudyRoot).not.toHaveBeenCalled();
    });

    test('signals onAllowed before the write when nothing blocks the add', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, []);

      const callOrder: string[] = [];
      mockToggleFSRSStudyRoot.mockImplementationOnce(async (..._args: unknown[]) => {
        callOrder.push('write');
        return true;
      });

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(999 as RootId, 'add', {
          onAllowed: () => callOrder.push('allowed'),
        });
      });

      // Order is the whole point: the sheet closes before the network round trip,
      // which is what keeps saving feeling like one tap.
      expect(callOrder).toEqual(['allowed', 'write']);
    });

    test('still allows removing despite a high backlog', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);
      queryClient.setQueryData(dueKey, twentyDue);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId, 'remove');
      });

      expect(mockToggleFSRSStudyRoot).toHaveBeenCalled();
    });

    test('fails open when the due cache is missing', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(2 as RootId, 'add');
      });

      expect(mockToggleFSRSStudyRoot).toHaveBeenCalled();
    });

    test('blocks adding when the due-specific cache is still empty but the full word list already shows the backlog', async () => {
      // Regression: the due-words query can still be mid-flight (its count
      // only shown via placeholderData, e.g. on the tab badge / Practice
      // screen) while the broader `fsrs-words` cache has already resolved.
      // The gate must derive the same due count from that cache instead of
      // reading an empty due-specific entry and waving the add through.
      queryClient.setQueryData(
        ['fsrs-words', 'test-user-id'],
        Array.from({ length: 20 }, (_, i) => ({ root_id: rootId(i + 1), fsrs_state: 0 })),
      );
      // No dueKey entry set — the due-specific query has not resolved yet.

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let returned: boolean | undefined;
      await act(async () => {
        returned = await result.current.handleRootPress(999 as RootId, 'add');
      });

      expect(returned).toBeUndefined();
      expect(mockToggleFSRSStudyRoot).not.toHaveBeenCalled();
    });

    // Regression: fsrsQueries.invalidateAll marks every fsrs-words query
    // stale but only actively refetches variants with a live observer. A
    // due-prefix entry nothing is currently watching kept its old (too-high)
    // count indefinitely and, via Math.max, could outvote a correct,
    // freshly-derived 0 — falsely re-blocking adds for minutes after the
    // backlog was actually cleared. A stale entry must be ignored so the gate
    // falls through to the fresh, derived count instead.
    test('ignores a stale due-cache entry and derives the count fresh instead', async () => {
      // Nothing due per the freshly-known full word list...
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      // ...but an old, now-stale due-prefix snapshot still says otherwise,
      // with no observer around to have refetched it.
      queryClient.setQueryData(dueKey, twentyDue);
      queryClient.invalidateQueries({ queryKey: dueKey });

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(999 as RootId, 'add');
      });

      expect(mockToggleFSRSStudyRoot).toHaveBeenCalled();
    });

    test('still blocks on a FRESH due-cache entry that agrees with the backlog', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, twentyDue);
      // No invalidation this time — the entry stays fresh.

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      let returned: boolean | undefined;
      await act(async () => {
        returned = await result.current.handleRootPress(999 as RootId, 'add');
      });

      expect(returned).toBeUndefined();
      expect(mockToggleFSRSStudyRoot).not.toHaveBeenCalled();
    });

    test('does not block just below the threshold', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(dueKey, twentyDue.slice(0, 19));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(2 as RootId, 'add');
      });

      expect(mockToggleFSRSStudyRoot).toHaveBeenCalled();
    });
  });

  describe('Mutation behavior', () => {
    test('calls service with correct params', async () => {
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(456 as RootId);
      });

      await waitFor(() => {
        expect(mockToggleFSRSStudyRoot).toHaveBeenCalledWith(
          'test-user-id',
          456,
          undefined,
          expect.objectContaining({ managed: true }),
        );
      });
    });
  });

  describe('Optimistic updates', () => {
    test('optimistically updates query data on mutate', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      // Check optimistic update was applied
      const data = queryClient.getQueryData(['fsrs-words', 'test-user-id']) as unknown[];
      expect(data.some((w: any) => w.root_id === 1)).toBeTruthy();
    });

    test('reverts optimistic update on error', async () => {
      const originalData = [{ root_id: 999 }];
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], originalData);
      mockToggleFSRSStudyRoot.mockRejectedValue(new Error('Server error'));

      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      await waitFor(() => {
        // One toast, from handleError, which names the connection when that is why.
        expect(jest.mocked(handleError)).toHaveBeenCalledWith(expect.any(Error), {
          toastMessage: STRINGS.ERROR_UPDATING_STUDY_LIST,
        });
      });
      expect(mockShowToast).not.toHaveBeenCalled();
      expect(warningFeedback).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData(['fsrs-words', 'test-user-id'])).toEqual(originalData);
    });

    test('a refused word leaves the others saved with it in the list', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 999 }]);
      mockToggleFSRSStudyRoot
        .mockRejectedValueOnce(new Error('Server error'))
        .mockResolvedValue(true);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await Promise.all([
          result.current.handleRootPress(1 as RootId, 'add'),
          result.current.handleRootPress(2 as RootId, 'add'),
        ]);
      });

      const words = queryClient.getQueryData<{ root_id: number }[]>(['fsrs-words', 'test-user-id']);
      expect(words?.map(({ root_id }) => root_id)).toEqual([999, 2]);
    });

    test('a removed word leaves the due lists at once, and returns if the removal fails', async () => {
      const dueKey = ['fsrs-words', 'test-user-id', 'due', { limit: 20 }];
      const words = [{ root_id: 1 }, { root_id: 2 }];
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], words);
      queryClient.setQueryData(dueKey, words);
      const request = Promise.withResolvers<never>();
      mockToggleFSRSStudyRoot.mockReturnValue(request.promise);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        void result.current.handleRootPress(1 as RootId, 'remove');
      });
      await waitFor(() => expect(queryClient.getQueryData(dueKey)).toEqual([{ root_id: 2 }]));

      await act(async () => request.reject(new Error('Server error')));
      await waitFor(() => expect(queryClient.getQueryData(dueKey)).toEqual(words));
    });
  });

  describe('refetchStudyWords callback', () => {
    test('calls refetchStudyWords on mutation success', async () => {
      const mockRefetch = jest.fn(async (..._args: unknown[]) => undefined);
      const { result } = await renderHook(() => useStudyWordMutations(mockRefetch), {
        wrapper,
      });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      await waitFor(() => {
        expect(mockRefetch).toHaveBeenCalled();
      });
    });

    test('a word save refreshes the study lists, not the audio playlist', async () => {
      // The playlist's tracks come from the reading list, which saving a word
      // does not touch; invalidating them re-fetched the reading list and
      // re-checked every article's audio cache on each save.
      const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(1 as RootId);
      });

      await waitFor(() => {
        expect(invalidate).toHaveBeenCalled();
      });
      const invalidatedKeys = invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0]);
      expect(invalidatedKeys).not.toContain('enhancedAudioTracks');
    });
  });

  // The save-a-word funnel: one Word Added to Study however the word was saved,
  // and the refusals that used to leave no trace at all.
  describe('analytics', () => {
    const eventsNamed = (name: string) =>
      jest.mocked(analytics.track).mock.calls.filter(([event]) => event === name);

    test('an add is one Word Added to Study, with how and where it was made', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 5 }]);
      const { result } = await renderHook(
        () => useStudyWordMutations(undefined, { source: 'article' }),
        {
          wrapper,
        },
      );

      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'add', { method: 'long_press' });
      });

      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY)).toEqual([
        [
          ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY,
          { root_id: rootId(1), method: 'long_press', source: 'article' },
        ],
      ]);
    });

    test("the word card's Save is the method when none is given", async () => {
      const { result } = await renderHook(
        () => useStudyWordMutations(undefined, { source: 'article' }),
        {
          wrapper,
        },
      );

      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'add');
      });

      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY)[0]?.[1]).toEqual(
        expect.objectContaining({ method: 'sheet' }),
      );
    });

    test('a removal is not a Word Added', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);
      mockToggleFSRSStudyRoot.mockResolvedValue(false);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'remove');
      });

      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY)).toHaveLength(0);
    });

    test('the daily limit refusing a save is a Word Add Refused', async () => {
      mockCanAddWord.mockResolvedValue(false);
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'add');
      });

      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADD_REFUSED)).toEqual([
        [ANALYTICS_EVENTS.WORD_ADD_REFUSED, { reason: 'daily_limit' }],
      ]);
      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY)).toHaveLength(0);
    });

    test('the due backlog refusing a save is a Word Add Refused', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      queryClient.setQueryData(
        ['fsrs-words', 'test-user-id', 'due'],
        Array.from({ length: 20 }, (_, i) => ({ root_id: i + 1 })),
      );
      const { result } = await renderHook(() => useStudyWordMutations(), { wrapper });

      await act(async () => {
        await result.current.handleRootPress(rootId(999), 'add');
      });

      expect(eventsNamed(ANALYTICS_EVENTS.WORD_ADD_REFUSED)).toEqual([
        [ANALYTICS_EVENTS.WORD_ADD_REFUSED, { reason: 'due_backlog' }],
      ]);
    });

    test('a save into an empty study list is the first saved word', async () => {
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], []);
      const onFirstWordSaved = jest.fn();
      const { result } = await renderHook(
        () => useStudyWordMutations(undefined, { onFirstWordSaved }),
        {
          wrapper,
        },
      );

      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'add');
      });

      expect(onFirstWordSaved).toHaveBeenCalledTimes(1);
    });

    test('a save next to other words, or with the list not loaded, is not', async () => {
      const onFirstWordSaved = jest.fn();
      const { result } = await renderHook(
        () => useStudyWordMutations(undefined, { onFirstWordSaved }),
        {
          wrapper,
        },
      );

      // Not loaded: unknown, so not claimed as the first
      await act(async () => {
        await result.current.handleRootPress(rootId(1), 'add');
      });
      queryClient.setQueryData(['fsrs-words', 'test-user-id'], [{ root_id: 1 }]);
      await act(async () => {
        await result.current.handleRootPress(rootId(2), 'add');
      });

      expect(onFirstWordSaved).not.toHaveBeenCalled();
    });
  });
});
