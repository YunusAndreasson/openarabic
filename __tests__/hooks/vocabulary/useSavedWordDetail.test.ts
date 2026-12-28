/**
 * One saved word, as the practice word screen and the `/word-detail` sheet both
 * load it. They used to load it separately, and the word screen also watched
 * the due queue it never read.
 */

import { describe, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { STRINGS } from '@/constants/strings';
import { createTestWord } from '@/__tests__/helpers/fsrsTestHelpers';
import { rootId } from '@/__tests__/helpers/ids';
import { useSavedWordDetail } from '@/hooks/vocabulary/useSavedWordDetail';
import type { StudyWord } from '@/types/vocabulary.types';

const queryKeys: unknown[] = [];
let mockAllWords: StudyWord[] = [];

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query'),
  useQuery: (options: { queryKey: unknown }) => {
    queryKeys.push(options.queryKey);
    return { data: mockAllWords, isLoading: false, error: null };
  },
}));

jest.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'test-user' } }),
}));

jest.mock('@/hooks/vocabulary/useRootEnrichment', () => ({
  useRootEnrichment: () => undefined,
}));

jest.mock('@/hooks/audio/useWordAudioPlayback', () => ({
  useWordAudioPlayback: () => () => Promise.resolve(),
}));

jest.mock('@/hooks/theme/useDebouncedArabicFontSize', () => ({
  useDebouncedArabicFontSize: () => 20,
}));

const saved = (id: number) =>
  createTestWord({
    root_id: rootId(id),
    root: { id, letters: 'فَسَاد', meaning: 'corruption', audio_url: '', audio_url_en: '' },
  });

describe('useSavedWordDetail', () => {
  test('reads the saved-word list and nothing else', async () => {
    queryKeys.length = 0;
    mockAllWords = [saved(42)];

    await renderHook(() => useSavedWordDetail(rootId(42)));

    expect(queryKeys.length).toBeGreaterThan(0);
    for (const key of queryKeys) {
      expect(key).toEqual(['fsrs-words', 'test-user']);
    }
  });

  test('refreshes the saved word deadline while the detail stays open', async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date(2026, 11, 12, 12));
      const due = new Date(Date.now() + 2000).toISOString();
      mockAllWords = [{ ...saved(42), fsrs_due: due }];
      const { result } = await renderHook(() => useSavedWordDetail(rootId(42)));
      expect(result.current.dueLabel).toBe(STRINGS.WORD_DUE_LATER_TODAY);
      await act(() => jest.advanceTimersByTime(2000));
      expect(result.current.dueLabel).toBe(STRINGS.WORD_DUE_NOW);
    } finally {
      jest.useRealTimers();
    }
  });

  test('resolves the word and its lemma', async () => {
    mockAllWords = [saved(42)];

    const { result } = await renderHook(() => useSavedWordDetail(rootId(42)));

    expect(result.current.word?.root_id).toBe(rootId(42));
    expect(result.current.arabicText).toBe('فَسَاد');
    expect(result.current.englishText).toBe('Corruption');
  });

  // A remove deletes the word from the cache before the surface has closed;
  // the surface has to keep showing it while it goes.
  test('holds the word once the cache loses it', async () => {
    mockAllWords = [saved(42)];
    const { result, rerender } = await renderHook(() => useSavedWordDetail(rootId(42)));

    mockAllWords = [];
    await rerender({});

    expect(result.current.word?.root_id).toBe(rootId(42));
  });

  test('a warm link to an unsaved root does not reuse the previous word', async () => {
    mockAllWords = [saved(42)];
    const { result, rerender } = await renderHook(
      ({ id }: { id: number }) => useSavedWordDetail(rootId(id)),
      { initialProps: { id: 42 } },
    );
    expect(result.current.word?.root_id).toBe(rootId(42));
    await rerender({ id: 2147483647 });
    expect(result.current.word).toBeUndefined();
  });

  test('a family member opens only when it is saved too', async () => {
    mockAllWords = [saved(42), saved(7)];

    const { result } = await renderHook(() => useSavedWordDetail(rootId(42)));

    expect(result.current.canOpenFamilyMember(rootId(7))).toBe(true);
    expect(result.current.canOpenFamilyMember(rootId(8))).toBe(false);
    // The word itself is in its own family; its row must not reopen this page.
    expect(result.current.canOpenFamilyMember(rootId(42))).toBe(false);
  });
});
