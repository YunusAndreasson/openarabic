import { onlineManager } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';

import type { Article, ArticleRootIndex } from '@/types/articles.types';
import { isKnownOffline } from '@/utils/network';

const DIRECTORY = 'public-articles-v1';
const RECENT_ARTICLE_LIMIT = 12;

async function readFile<T>(name: string): Promise<T | null> {
  try {
    const file = new File(Paths.cache, DIRECTORY, name);
    if (file.exists) return JSON.parse(await file.text()) as T;
  } catch {
    // The OS may evict a file even after the existence check.
  }
  return null;
}

export const publicArticleCache = {
  // Only public IDs enter this file. The current catalog decides which cards
  // can be displayed, even if a text is unpublished before the next refresh.
  async rootIndex(
    fetchOnline: () => Promise<ArticleRootIndex>,
    maxAge: number,
  ): Promise<ArticleRootIndex> {
    const name = 'roots-v1.json';
    const saved = await readFile<{ savedAt: number; index: ArticleRootIndex }>(name);
    const age = Date.now() - (saved?.savedAt ?? 0);
    if (saved?.index && age >= 0 && age < maxAge) return saved.index;
    const value = await publicArticleCache.read(name, async () => ({
      index: await fetchOnline(),
      savedAt: Date.now(),
    }));
    return value.index;
  },

  async savedCatalog(): Promise<Article[] | null> {
    const articles = await readFile<Article[]>('catalog.json');
    return Array.isArray(articles) && articles.length ? articles : null;
  },

  async read<T>(name: string, fetchOnline: () => Promise<T>): Promise<T> {
    if (!onlineManager.isOnline() || (await isKnownOffline())) {
      const saved = await readFile<T>(name);
      if (saved !== null) return saved;
      throw new Error('Public article data is unavailable offline');
    }

    const value = await fetchOnline();
    try {
      const directory = new Directory(Paths.cache, DIRECTORY);
      directory.create({ idempotent: true, intermediates: true });
      await new File(directory, name).write(JSON.stringify(value));
      const details = directory
        .list()
        .filter(
          (entry): entry is File => entry instanceof File && entry.name.startsWith('article-'),
        );
      details.sort((a, b) => (b.lastModified ?? 0) - (a.lastModified ?? 0));
      for (const file of details.slice(RECENT_ARTICLE_LIMIT)) file.delete();
    } catch {
      // Cache storage is opportunistic. A successful catalog read is still usable.
    }
    return value;
  },

  size(): number {
    const directory = new Directory(Paths.cache, DIRECTORY);
    return directory.exists ? (directory.size ?? 0) : 0;
  },

  clear() {
    const directory = new Directory(Paths.cache, DIRECTORY);
    if (directory.exists) directory.delete();
  },
};
