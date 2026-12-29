import { onlineManager } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';

import type { Article, ArticleRootIndex } from '@/types/articles.types';
import type { ArticleId } from '@/types/branded.types';
import { withTimeout } from '@/utils/async';
import { isKnownOffline } from '@/utils/network';
import { isNetworkFailure } from '@/utils/networkErrors';

const DIRECTORY = 'public-articles-v1';
const RECENT_ARTICLE_LIMIT = 12;
/** How long a text already on the device waits for a newer one. */
const SAVED_ARTICLE_WAIT_MS = 3000;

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
  /**
   * One text, from the device if the network does not answer. Connected to
   * Wi-Fi that has no internet, a saved text used to wait out every retry and
   * then fail. An answer later than the wait is saved for the next opening.
   */
  async article<T>(id: ArticleId, fetchOnline: () => Promise<T>): Promise<T> {
    const name = `article-${id}.json`;
    const online = publicArticleCache.read(name, fetchOnline);
    try {
      return await withTimeout(
        online,
        SAVED_ARTICLE_WAIT_MS,
        async () => (await readFile<T>(name)) ?? online,
      );
    } catch (error) {
      const saved = isNetworkFailure(error) ? await readFile<T>(name) : null;
      if (saved === null) throw error;
      return saved;
    }
  },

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

  async savedText(id: number): Promise<Article | null> {
    const article = await readFile<Article>(`article-${id}.json`);
    return article?.article_sentences.length ? article : null;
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
