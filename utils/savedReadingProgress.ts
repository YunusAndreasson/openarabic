import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS, scopedKey } from '@/constants/storageKeys';
import type { ReadingProgress } from '@/services/readingProgress';
import type { ArticleId } from '@/types/branded.types';

/**
 * The reader's progress as this device last knew it.
 *
 * Explore chooses its rails from reading progress, which only arrives a moment
 * after the first frame. Without a copy on the device, a returning reader saw
 * "Getting started" turn into "Continue reading" on every launch. Only Explore's
 * first choice reads this; the server's rows replace it as soon as they arrive.
 *
 * Rows are kept as tuples because the query cache holds a `Map`, which JSON
 * cannot carry, and because this is rewritten as the reader moves down a text.
 */
type SavedRow = [article: number, sentence: number, total: number, updatedAt: string | null];
type ProgressMap = ReadonlyMap<ArticleId, ReadingProgress>;

const NOTHING_SAVED: ProgressMap = new Map();
let loaded: { userId: string; rows: ProgressMap } | null = null;

const storageKey = (userId: string) => scopedKey(STORAGE_KEYS.READING_PROGRESS, userId);

const isSavedRow = (row: unknown): row is SavedRow =>
  Array.isArray(row) &&
  row.slice(0, 3).every(value => typeof value === 'number') &&
  (row[3] === null || typeof row[3] === 'string');

/** Read the copy into memory. Awaited before a session is published; never rejects. */
export async function loadSavedReadingProgress(userId: string): Promise<void> {
  if (loaded?.userId === userId) return;
  const rows = new Map<ArticleId, ReadingProgress>();
  try {
    const stored: unknown = JSON.parse((await AsyncStorage.getItem(storageKey(userId))) ?? '[]');
    for (const row of Array.isArray(stored) ? stored.filter(isSavedRow) : []) {
      const [article, sentence, total, updatedAt] = row;
      rows.set(article as ArticleId, {
        article_id: article,
        user_id: userId,
        last_sentence_read: sentence,
        total_sentences: total,
        created_at: updatedAt,
        updated_at: updatedAt,
      });
    }
  } catch {
    // Unreadable is the same as never saved: Explore waits for the server.
  }
  loaded = { userId, rows };
}

export const getSavedReadingProgress = (userId: string | undefined): ProgressMap =>
  userId && loaded?.userId === userId ? loaded.rows : NOTHING_SAVED;

/** Keep the rows for the next launch. Best effort; never rejects. */
export async function saveReadingProgress(userId: string, progress: ProgressMap): Promise<void> {
  loaded = { userId, rows: progress };
  const rows = [...progress.values()].map((row): SavedRow => [
    row.article_id,
    row.last_sentence_read,
    row.total_sentences,
    row.updated_at,
  ]);
  try {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(rows));
  } catch {
    // The next change writes the whole copy again.
  }
}
