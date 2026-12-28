import { onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { useExploreCatalog } from '@/hooks/explore/useExploreCatalog';
import { articlesService } from '@/services/articles';
import { publicArticleCache } from '@/services/publicArticleCache';
import type { Article } from '@/types/articles.types';

jest.mock('@/services/articles');

test('a cold offline Explore offers retry and finishes loading after reconnect', async () => {
  const { wrapper, queryClient } = createHookTestWrapper();
  const originallyOnline = onlineManager.isOnline();
  onlineManager.setOnline(false);
  jest.mocked(articlesService.getArticles).mockResolvedValue([]);
  try {
    const { result } = await renderHook(() => useExploreCatalog(false), { wrapper });
    await waitFor(() => expect(result.current.hasCatalogFailed).toBe(true));
    expect(result.current.isCatalogLoading).toBe(false);
    expect(articlesService.getArticles).not.toHaveBeenCalled();

    await act(async () => {
      void result.current.refetchCatalog();
      onlineManager.setOnline(true);
    });
    await waitFor(() => expect(result.current.hasCatalogFailed).toBe(false));
    await waitFor(() => expect(result.current.isCatalogLoading).toBe(false));
    expect(articlesService.getArticles).toHaveBeenCalledTimes(1);
  } finally {
    queryClient.clear();
    onlineManager.setOnline(originallyOnline);
  }
});

test('shows saved articles while the live catalog loads and respects an empty refresh', async () => {
  const { wrapper, queryClient } = createHookTestWrapper();
  const saved = [{ title: 'Saved' } as Article];
  const disk = jest.spyOn(publicArticleCache, 'savedCatalog').mockResolvedValue(saved);
  const live = Promise.withResolvers<Article[]>();
  jest.mocked(articlesService.getArticles).mockReturnValue(live.promise);
  try {
    const { result } = await renderHook(() => useExploreCatalog(false), { wrapper });
    await waitFor(() => expect(result.current.articlesData).toEqual(saved));
    expect(result.current.isCatalogLoading).toBe(false);
    expect(queryClient.getQueryData(['articles'])).toBeUndefined();
    await act(async () => {
      live.resolve([]);
    });
    await waitFor(() => expect(result.current.articlesData).toEqual([]));
  } finally {
    disk.mockRestore();
    queryClient.clear();
  }
});

test('a live catalog that says the same leaves the texts on screen untouched', async () => {
  const { wrapper, queryClient } = createHookTestWrapper();
  const saved = [{ title: 'Same' }, { title: 'Old' }] as Article[];
  const disk = jest.spyOn(publicArticleCache, 'savedCatalog').mockResolvedValue(saved);
  const live = Promise.withResolvers<Article[]>();
  jest.mocked(articlesService.getArticles).mockReturnValue(live.promise);
  try {
    const { result } = await renderHook(() => useExploreCatalog(false), { wrapper });
    await waitFor(() => expect(result.current.articlesData).toEqual(saved));
    const [same] = result.current.articlesData;
    await act(async () => {
      live.resolve([{ title: 'Same' }, { title: 'New' }] as Article[]);
    });
    await waitFor(() => expect(result.current.articlesData[1]?.title).toBe('New'));
    expect(result.current.articlesData[0]).toBe(same);
  } finally {
    disk.mockRestore();
    queryClient.clear();
  }
});
