import { renderHook, waitFor } from '@testing-library/react-native';

import { articleId, rootId } from '@/__tests__/helpers/ids';
import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { rootEnrichmentQueries } from '@/constants/queries';
import { useArticleRootsPrefetch } from '@/hooks/articles/useArticleRootsPrefetch';
import type { SentenceWord } from '@/types/vocabulary.types';

const mockGetByRootIds = jest.fn();
jest.mock('@/services/rootEnrichment', () => ({
  rootEnrichmentService: { getByRootIds: (ids: number[]) => mockGetByRootIds(ids) },
}));

const word = (id: number) => ({ root_id: rootId(id) }) as SentenceWord;
const words = new Map([
  [1, [word(7), word(8)]],
  [2, [word(7)]],
]);

test('asks for nothing until a word is opened, then for each root of the text once', async () => {
  const found = { rootId: 7 };
  mockGetByRootIds.mockResolvedValue(new Map([[7, found]]));
  const { wrapper, queryClient } = createHookTestWrapper();
  const { rerender } = await renderHook(
    ({ open }: { open: boolean }) =>
      useArticleRootsPrefetch(open ? articleId(559) : undefined, words),
    { wrapper, initialProps: { open: false } },
  );
  expect(mockGetByRootIds).not.toHaveBeenCalled();

  await rerender({ open: true });
  const cached = (id: number) =>
    queryClient.getQueryData(rootEnrichmentQueries.detail(rootId(id)).queryKey);
  await waitFor(() => expect(cached(7)).toBe(found));
  // Known to have no entry, so its card doesn't ask again.
  expect(cached(8)).toBeNull();

  await rerender({ open: false });
  await rerender({ open: true });
  expect(mockGetByRootIds).toHaveBeenCalledTimes(1);
  expect(mockGetByRootIds).toHaveBeenCalledWith([7, 8]);
});
