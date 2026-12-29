/**
 * useAddCommonWords Hook Tests
 *
 * Regression coverage for the bulk "Add common words" quick-start reserving
 * today's daily-word-limit quota for what it actually adds — previously this
 * bulk path invalidated the study-word cache but never touched the daily
 * counter, so the per-word add path (article/dictionary) could add a full
 * SECOND daily allowance right on top of a quick-start.
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { onlineManager, QueryClient } from '@tanstack/react-query';
import React from 'react';

import { createHookTestWrapper, type HookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { ANALYTICS_EVENTS } from '@/constants/analytics';
import { STRINGS } from '@/constants/strings';
import { useAddCommonWords } from '@/hooks/practice/useAddCommonWords';
import { analytics } from '@/services/analytics';

const mockShowToast = jest.fn();
const mockGetCommonRoots = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const mockAddMultipleRoots = jest.fn(async (..._args: unknown[]) => 4);
const mockIncrementDailyWordCount = jest.fn(async (..._args: unknown[]) => true);
jest.mock('@/components/providers', () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'test-user-id' } }),
}));

jest.mock('@/hooks/vocabulary', () => ({
  useDailyWordLimit: () => ({
    incrementDailyWordCount: mockIncrementDailyWordCount,
  }),
}));

jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: {
    getCommonRoots: (...args: unknown[]) => mockGetCommonRoots(...args),
    addMultipleRoots: (...args: unknown[]) => mockAddMultipleRoots(...args),
  },
}));

jest.mock('@/services/analytics', () => ({
  analytics: { track: jest.fn() },
}));

jest.mock('@/utils/onboardingStorage', () => ({
  markOnboardingStep: jest.fn(async (..._args: unknown[]) => undefined),
}));

jest.mock('@/utils/haptics', () => ({
  successFeedback: jest.fn(),
}));

jest.mock('@/utils/errorHandling', () => ({
  handleError: jest.fn(),
}));

describe('useAddCommonWords', () => {
  let queryClient: QueryClient;
  let wrapper: HookTestWrapper;

  beforeEach(() => {
    jest.clearAllMocks();
    ({ wrapper, queryClient } = createHookTestWrapper());

    mockGetCommonRoots.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        letters: `w${i}`,
        meaning: `word ${i}`,
        audio_url: '',
        audio_url_en: '',
      })),
    );
    mockIncrementDailyWordCount.mockResolvedValue(true);
  });

  test('reserves quota for the words actually added in one batch', async () => {
    mockAddMultipleRoots.mockResolvedValue(4);

    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });

    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));

    await act(() => {
      result.current.addWords();
    });

    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()[0]?.state.status).toBe('success'),
    );

    expect(mockIncrementDailyWordCount).toHaveBeenCalledTimes(1);
    expect(mockIncrementDailyWordCount).toHaveBeenCalledWith({ addedCount: 4 });
  });

  // The starter deck is a way of saving words too, so the save funnel's one
  // event counts it, by its own method; Common Words Added keeps its history.
  test('counts in the save funnel as Word Added to Study by common_words', async () => {
    mockAddMultipleRoots.mockResolvedValue(4);

    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });
    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));
    await act(() => {
      result.current.addWords();
    });
    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()[0]?.state.status).toBe('success'),
    );

    expect(analytics.track).toHaveBeenCalledWith(ANALYTICS_EVENTS.COMMON_WORDS_ADDED, { count: 4 });
    expect(analytics.track).toHaveBeenCalledWith(ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY, {
      method: 'common_words',
      source: 'practice',
      count: 4,
    });
  });

  test('reserves nothing when every common word is already in study (addedCount 0)', async () => {
    mockAddMultipleRoots.mockResolvedValue(0);

    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });

    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));

    await act(() => {
      result.current.addWords();
    });

    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()[0]?.state.status).toBe('success'),
    );

    expect(mockIncrementDailyWordCount).not.toHaveBeenCalled();
    // Nothing was saved, so nothing joins the save funnel
    expect(analytics.track).not.toHaveBeenCalledWith(
      ANALYTICS_EVENTS.WORD_ADDED_TO_STUDY,
      expect.anything(),
    );
  });

  test('reserves a full 10 slots when the whole starter set is new', async () => {
    mockAddMultipleRoots.mockResolvedValue(10);

    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });

    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));

    await act(() => {
      result.current.addWords();
    });

    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()[0]?.state.status).toBe('success'),
    );

    expect(mockIncrementDailyWordCount).toHaveBeenCalledTimes(1);
    expect(mockIncrementDailyWordCount).toHaveBeenCalledWith({ addedCount: 10 });
  });

  test('offline, says so instead of spinning on a write that cannot leave', async () => {
    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });
    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));

    onlineManager.setOnline(false);
    try {
      await act(() => result.current.addWords());
    } finally {
      onlineManager.setOnline(true);
    }

    expect(mockShowToast).toHaveBeenCalledWith(
      STRINGS.NO_INTERNET_CONNECTION,
      undefined,
      expect.any(String),
    );
    expect(result.current.isLoading).toBe(false);
    expect(mockAddMultipleRoots).not.toHaveBeenCalled();
  });

  test('does not reserve quota when the mutation fails', async () => {
    mockAddMultipleRoots.mockRejectedValue(new Error('network failure'));

    const { result } = await renderHook(() => useAddCommonWords(), { wrapper });

    await waitFor(() => expect(result.current.hasWordsAvailable).toBe(true));

    await act(() => {
      result.current.addWords();
    });

    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()[0]?.state.status).toBe('error'),
    );

    expect(mockIncrementDailyWordCount).not.toHaveBeenCalled();
  });
});
