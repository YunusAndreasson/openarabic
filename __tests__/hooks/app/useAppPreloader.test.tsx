// Background preloading must settle offline so its lock can be released.

import { act, renderHook } from '@testing-library/react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as Sentry from '@sentry/react-native';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query';
import React from 'react';

import { createPostgrestErrorMock } from '@/__tests__/helpers/serviceMocks';
import { articleQueries } from '@/constants/queries';
import { useAppPreloader } from '@/hooks/app/useAppPreloader';
import { articlesService } from '@/services/articles';
import { ReadingProgressService } from '@/services/readingProgress';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';
import { retryWhileOnline } from '@/utils/queryRetry';
import { SupabaseRequestError } from '@/utils/supabaseHelpers';

jest.mock('@/services/supabase', () => ({
  supabase: { from: jest.fn() },
  checkAuthentication: jest.fn(),
}));
jest.mock('@/services/articles', () => ({
  articlesService: { getArticles: jest.fn() },
}));
jest.mock('@/services/readingProgress', () => ({
  ReadingProgressService: { getBulkProgress: jest.fn() },
}));
jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: { getFSRSWords: jest.fn() },
}));
let mockUser: { id: string } | null = null;
jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({ user: mockUser }),
}));
jest.mock('@/utils/runWhenIdle', () => ({ runWhenIdle: jest.fn() }));

/** What a request made with no connection resolves to, after executeQuery. */
const noConnection = () =>
  Promise.reject(
    new SupabaseRequestError(createPostgrestErrorMock('TypeError: Network request failed'), 0),
  );

describe('useAppPreloader background warmup', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    mockUser = { id: 'user-1' };
    jest.useFakeTimers();
    // The app's own query defaults (app/_layout.tsx): fetches pause while
    // offline, and the retry policy is the shared one.
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { networkMode: 'online', retry: retryWhileOnline(3), gcTime: Infinity },
      },
    });
    jest.mocked(articlesService.getArticles).mockImplementation(noConnection);
    jest.mocked(ReadingProgressService.getBulkProgress).mockImplementation(noConnection);
    jest.mocked(studyWordsFSRSService.getFSRSWords).mockImplementation(noConnection);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    queryClient.clear();
    jest.useRealTimers();
  });

  const renderPreloader = () =>
    renderHook(() => useAppPreloader(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  test('a signed-out launch and resume leave the catalog and private data untouched', async () => {
    mockUser = null;
    const { result } = await renderPreloader();
    await act(async () => {
      await result.current.preloadAppData();
      await result.current.preloadAppData();
    });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(articlesService.getArticles).not.toHaveBeenCalled();
    expect(studyWordsFSRSService.getFSRSWords).not.toHaveBeenCalled();
  });

  test('an offline cold start settles every awaited preload query', async () => {
    onlineManager.setOnline(false);
    const { result } = await renderPreloader();

    await act(async () => {
      await result.current.preloadAppData();
    });

    expect(result.current.isLoaded).toBe(true);
    // Rejected on the first attempt — not left paused waiting for the network.
    expect(queryClient.getQueryState(['articles'])).toMatchObject({
      status: 'error',
      fetchStatus: 'idle',
    });
    expect(articlesService.getArticles).not.toHaveBeenCalled();
  });

  test('a screen that leaves during the preload cancels its fetch, which is no error', async () => {
    // Reads the signal, as the real service does: only then does TanStack
    // cancel a fetch whose last screen has gone.
    jest.mocked(articlesService.getArticles).mockImplementation(
      request =>
        new Promise((_resolve, reject) => {
          request?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const { result } = await renderPreloader();
    const leaveScreen = new QueryObserver(queryClient, articleQueries.all()).subscribe(() => {});

    await act(async () => {
      const preload = result.current.preloadAppData();
      await Promise.resolve();
      leaveScreen();
      await preload;
    });

    expect(result.current.isLoaded).toBe(true);
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  test('an online failure is not retried during preloading', async () => {
    const { result } = await renderPreloader();

    await act(async () => {
      await result.current.preloadAppData();
    });

    expect(result.current.isLoaded).toBe(true);
    expect(articlesService.getArticles).toHaveBeenCalledTimes(1);
  });
});
