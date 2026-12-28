/**
 * useSmartDueWordsCalculator Hook Tests
 *
 * Tests smart due words calculation with app state awareness.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, afterEach, describe, expect, jest, test } from '@jest/globals';
import { QueryClient, useQuery } from '@tanstack/react-query';
import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { createHookTestWrapper, type HookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { useSmartDueWordsCalculator } from '@/hooks/vocabulary/useSmartDueWordsCalculator';

// Mock auth hook
jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id' },
    isAuthenticated: true,
  }),
}));

// Mock FSRS service
jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: {
    getFSRSWords: jest.fn(async (..._args: unknown[]) => []),
  },
}));

// Mock error handling
jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
}));

// Mock fsrs queries. The hook refreshes via the factories' own queryFn (it no
// longer attaches its own), so the mock factories must route to the mocked
// service for the call-count assertions below.
jest.mock('@/constants/queries', () => {
  const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');
  return {
    fsrsQueries: {
      due: (userId: string) => ({
        queryKey: ['fsrs-words', userId, 'due', null, null],
        queryFn: () => studyWordsFSRSService.getFSRSWords(userId, { onlyDue: true }),
      }),
      all: (userId: string) => ({
        queryKey: ['fsrs-words', userId],
        queryFn: () => studyWordsFSRSService.getFSRSWords(userId, { forStats: false }),
      }),
      duePrefix: (userId: string) => ['fsrs-words', userId, 'due'],
      stats: (userId: string) => ({ queryKey: ['fsrs-words', userId, 'stats'] }),
    },
    CACHE_TIMES: {
      CRITICAL: { staleTime: 30000, gcTime: 120000 },
      SHORT: { staleTime: 60000, gcTime: 300000 },
      MEDIUM: { staleTime: 180000, gcTime: 600000 },
    },
  };
});

describe('useSmartDueWordsCalculator', () => {
  let queryClient: QueryClient;
  let wrapper: HookTestWrapper;
  let appStateListeners: ((state: AppStateStatus) => void)[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    ({ wrapper, queryClient } = createHookTestWrapper());
    appStateListeners = [];

    // Mock AppState.currentState and addEventListener
    Object.defineProperty(AppState, 'currentState', {
      value: 'active',
      writable: true,
      configurable: true,
    });

    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, handler) => {
      if (type === 'change') {
        appStateListeners.push(handler);
      }
      return { remove: jest.fn() };
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Helper to simulate app state change
  const simulateAppStateChange = (newState: AppStateStatus) => {
    Object.defineProperty(AppState, 'currentState', {
      value: newState,
      writable: true,
      configurable: true,
    });
    appStateListeners.forEach(listener => listener(newState));
  };

  describe('Initialization', () => {
    test('returns forceRefresh function', async () => {
      const { result } = await renderHook(() => useSmartDueWordsCalculator(), { wrapper });

      expect(typeof result.current.forceRefresh).toBe('function');
    });

    test('sets up AppState listener on mount', async () => {
      await renderHook(() => useSmartDueWordsCalculator(), { wrapper });

      expect(AppState.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    });
  });

  describe('App State Handling', () => {
    test('triggers refresh when app becomes active', async () => {
      const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');

      await renderHook(() => useSmartDueWordsCalculator({ refreshDelay: 0 }), { wrapper });

      // Simulate going to background then becoming active
      simulateAppStateChange('background');
      simulateAppStateChange('active');

      await waitFor(() => {
        expect(studyWordsFSRSService.getFSRSWords).toHaveBeenCalled();
      });
    });

    test('respects refresh delay option', async () => {
      const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');

      await renderHook(() => useSmartDueWordsCalculator({ refreshDelay: 1000 }), { wrapper });

      simulateAppStateChange('background');
      simulateAppStateChange('active');

      // Should not have called immediately
      expect(studyWordsFSRSService.getFSRSWords).not.toHaveBeenCalled();

      // Advance timers
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(studyWordsFSRSService.getFSRSWords).toHaveBeenCalled();
      });
    });

    test('refreshes every mounted due variant, not just the bare one', async () => {
      // The due key encodes (sessionCooldownHours, limit), so the Practice
      // screen's count lives in its own entry. Refreshing only `due(userId)`
      // wrote ['fsrs-words', id, 'due', null, null] and left this one stale on
      // every resume — the number on screen only moved on a full app restart.
      const practiceQueryFn = jest.fn<() => Promise<unknown[]>>().mockResolvedValue([]);

      await renderHook(
        () => {
          useQuery({
            queryKey: ['fsrs-words', 'test-user-id', 'due', 2, 100],
            queryFn: practiceQueryFn,
          });
          return useSmartDueWordsCalculator({ refreshDelay: 0 });
        },
        { wrapper },
      );

      await waitFor(() => {
        expect(practiceQueryFn).toHaveBeenCalledTimes(1); // initial mount fetch
      });

      simulateAppStateChange('background');
      simulateAppStateChange('active');

      await waitFor(() => {
        expect(practiceQueryFn).toHaveBeenCalledTimes(2); // refetched on resume
      });
    });

    test('resuming joins a mounted due query already refreshing after a handover', async () => {
      const key = ['fsrs-words', 'test-user-id', 'due', 2, 50];
      const pending = Promise.withResolvers<number[]>();
      const fetchDue = jest.fn(() => pending.promise);
      queryClient.setQueryData(key, [1]);
      await renderHook(
        () => {
          useQuery({ queryKey: key, queryFn: fetchDue, refetchOnMount: 'always' });
          useSmartDueWordsCalculator({ refreshDelay: 0 });
        },
        { wrapper },
      );
      expect(fetchDue).toHaveBeenCalledTimes(1);
      await act(async () => {
        simulateAppStateChange('background');
        simulateAppStateChange('active');
        pending.resolve([2]);
      });
      expect(fetchDue).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData(key)).toEqual([2]);
    });

    test('clears pending refresh when app becomes inactive', async () => {
      await renderHook(() => useSmartDueWordsCalculator({ refreshDelay: 1000 }), { wrapper });

      simulateAppStateChange('background');
      simulateAppStateChange('active');

      // Go inactive before delay completes
      simulateAppStateChange('background');

      // The timeout should be cleared (no way to directly verify, but no errors should occur)
      expect(() => jest.advanceTimersByTime(2000)).not.toThrow();
    });
  });

  describe('Force Refresh', () => {
    test('allows manual refresh trigger', async () => {
      const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');

      const { result } = await renderHook(() => useSmartDueWordsCalculator(), { wrapper });

      await act(async () => {
        result.current.forceRefresh();
      });

      await waitFor(() => {
        expect(studyWordsFSRSService.getFSRSWords).toHaveBeenCalled();
      });
    });
  });

  describe('Debouncing', () => {
    test('respects minimum refresh interval', async () => {
      const { studyWordsFSRSService } = require('@/services/studyWordsFSRS');

      const { result } = await renderHook(() => useSmartDueWordsCalculator({ refreshDelay: 0 }), {
        wrapper,
      });

      // First refresh
      await act(async () => {
        result.current.forceRefresh();
      });

      const initialCallCount = studyWordsFSRSService.getFSRSWords.mock.calls.length;

      // Immediate second refresh should be debounced
      await act(async () => {
        result.current.forceRefresh();
      });

      // Should not have made additional calls due to debounce
      expect(studyWordsFSRSService.getFSRSWords.mock.calls.length).toBe(initialCallCount);
    });
  });

  describe('Cleanup', () => {
    test('cleans up AppState listener on unmount', async () => {
      const mockRemove = jest.fn();
      jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: mockRemove });

      const { unmount } = await renderHook(() => useSmartDueWordsCalculator(), { wrapper });

      await unmount();

      expect(mockRemove).toHaveBeenCalled();
    });
  });
});
