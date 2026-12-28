import { useQuery } from '@tanstack/react-query';

import { articleQueries } from '@/constants/queries';

export function useExploreCatalog(isRefreshing: boolean) {
  const { data, isLoading, isFetching, isPaused, isError, refetch } = useQuery(
    articleQueries.all(),
  );
  // The live catalog has infinite staleTime. Seeding it with yesterday's file
  // would suppress the startup refresh and leave newly published texts out.
  const { data: saved } = useQuery({
    ...articleQueries.saved(),
    enabled: data === undefined,
    subscribed: data === undefined,
  });
  const articlesData = data ?? saved ?? [];
  const hasCatalog = articlesData.length > 0;
  // A cold offline query is pending but paused. Only a running fetch needs a spinner.
  const isCatalogLoading = !hasCatalog && !isRefreshing && (isLoading || (isError && isFetching));
  const hasCatalogFailed = !hasCatalog && (isPaused || isError) && !isCatalogLoading;
  return { articlesData, isCatalogLoading, hasCatalogFailed, refetchCatalog: refetch };
}
