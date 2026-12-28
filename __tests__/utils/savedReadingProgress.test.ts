import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { accountOwnedStorageKeys } from '@/constants/storageKeys';
import type { ReadingProgress } from '@/services/readingProgress';
import type { ArticleId } from '@/types/branded.types';
import {
  getSavedReadingProgress,
  loadSavedReadingProgress,
  saveReadingProgress,
} from '@/utils/savedReadingProgress';

const KEY = '@openarabic/reader/progress.v1:reader';
const disk = new Map<string, string>();
const row: ReadingProgress = {
  article_id: 7,
  user_id: 'reader',
  last_sentence_read: 3,
  total_sentences: 12,
  created_at: '2026-10-01',
  updated_at: '2026-10-02',
};

describe('savedReadingProgress', () => {
  beforeEach(async () => {
    disk.clear();
    jest.mocked(AsyncStorage.getItem).mockImplementation(async key => disk.get(key) ?? null);
    jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => {
      disk.set(key, value);
    });
    // Another reader in memory, so each load reads the disk.
    await loadSavedReadingProgress('someone-else');
  });

  test('gives the next launch the rows this one saved', async () => {
    await saveReadingProgress('reader', new Map([[7 as ArticleId, row]]));
    await loadSavedReadingProgress('someone-else');
    await loadSavedReadingProgress('reader');

    expect(getSavedReadingProgress('reader').get(7 as ArticleId)).toMatchObject({
      last_sentence_read: 3,
      total_sentences: 12,
      updated_at: '2026-10-02',
    });
  });

  test('never shows one account the rows of another', async () => {
    await saveReadingProgress('reader', new Map([[7 as ArticleId, row]]));

    expect(getSavedReadingProgress('someone-else').size).toBe(0);
    expect(getSavedReadingProgress(undefined).size).toBe(0);
    expect(accountOwnedStorageKeys('reader')).toContain(KEY);
  });

  test('keeps the readable rows of a damaged copy', async () => {
    disk.set(KEY, '[[1,2],["x",2,3,null],[7,3,12,null]]');
    await loadSavedReadingProgress('reader');
    expect([...getSavedReadingProgress('reader').keys()]).toEqual([7]);
  });

  test.each(['not json', '{"a":1}', 'null'])(
    'treats an unreadable copy as nothing saved: %s',
    async stored => {
      disk.set(KEY, stored);
      await loadSavedReadingProgress('reader');
      expect(getSavedReadingProgress('reader').size).toBe(0);
    },
  );

  test('does not hold up sign-in when storage fails', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disk'));
    await expect(loadSavedReadingProgress('reader')).resolves.toBeUndefined();
  });
});
