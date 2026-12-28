import { useQuery } from '@tanstack/react-query';

import { rootEnrichmentQueries } from '@/constants/queries';
import type { RootId } from '@/types/branded.types';
import type { RootEnrichment } from '@/types/rootEnrichment.types';

/**
 * Undefined only while waiting for the first result. A missing explanation,
 * an offline pause or a failed lookup should never hold up the rest of a word.
 */
export function useRootEnrichment(rootId: RootId | undefined): RootEnrichment | null | undefined {
  const { data, isLoading } = useQuery(rootEnrichmentQueries.detail(rootId));
  return isLoading ? undefined : (data ?? null);
}
