import { onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Provider } from 'react-redux';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { setupTestStore } from '@/__tests__/helpers/testStore';
import { fsrsQueries } from '@/constants/queries';
import { useWordNotes } from '@/hooks/articles/useWordNotes';
import { accountSwitched } from '@/store/accountActions';
import { setReaderEnglish, wordTold } from '@/store/settingsSlice';
import type { ArticleSentence } from '@/types/articles.types';
import type { StudyWord } from '@/types/vocabulary.types';

jest.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 'reader' } }) }));

const word = (id: number, word_form: string, english: string) => ({
  id,
  root_id: id,
  sentence_id: 1,
  position: id,
  word_form,
  english,
  root: { id, letters: word_form, meaning: english },
  word_type: { id: 1, name: 'noun' },
});
const text = [
  {
    id: 1,
    position: 1,
    arabic: 'كِتَاب بَيْت',
    english: 'a book, a house',
    sentence_words: [word(1, 'كِتَاب', 'book'), word(2, 'بَيْت', 'house')],
  },
] as unknown as ArticleSentence[];

const remembered = (root_id: number) =>
  ({
    root_id,
    fsrs_state: 2,
    fsrs_stability: 40,
    fsrs_difficulty: 5,
    fsrs_reps: 5,
    fsrs_last_review: new Date().toISOString(),
  }) as StudyWord;

async function open(studied: StudyWord[] | undefined) {
  const { wrapper: Queries, queryClient } = createHookTestWrapper();
  const { queryKey } = fsrsQueries.all('reader');
  if (studied) queryClient.setQueryData(queryKey, studied);
  const store = setupTestStore();
  store.dispatch(setReaderEnglish('notes'));
  const { result } = await renderHook(() => useWordNotes(text), {
    wrapper: ({ children }: PropsWithChildren) => (
      <Provider store={store}>
        <Queries>{children}</Queries>
      </Provider>
    ),
  });
  await waitFor(() => expect(result.current.count).toBeDefined());
  const notes = () => result.current.notesOf(1)?.map(({ root_id }) => root_id);
  return {
    result,
    store,
    notes,
    study: (all: StudyWord[]) => queryClient.setQueryData(queryKey, all),
  };
}

test('what is learned while a text is open does not move its lines', async () => {
  const { notes, study } = await open([remembered(1)]);
  expect(notes()).toEqual([2]);
  await act(async () => study([remembered(1), remembered(2)]));
  expect(notes()).toEqual([2]);
});

test('without a connection every word is noted, until the practice list answers', async () => {
  onlineManager.setOnline(false);
  try {
    const { notes, study } = await open(undefined);
    expect(notes()).toEqual([1, 2]);
    await act(async () => study([remembered(1)]));
    await waitFor(() => expect(notes()).toEqual([2]));
    await act(async () => study([remembered(1), remembered(2)]));
    expect(notes()).toEqual([2]);
  } finally {
    onlineManager.setOnline(true);
  }
});

test('a word the reader says they know goes at once, and can come back', async () => {
  const { notes, store } = await open([]);
  expect(notes()).toEqual([1, 2]);
  await act(async () => store.dispatch(wordTold({ rootId: 2, known: true })));
  expect(notes()).toEqual([1]);
  await act(async () => store.dispatch(wordTold({ rootId: 2, known: false })));
  expect(notes()).toEqual([1, 2]);
});

test('with the translation in place there are no notes, and on request none either', async () => {
  const { result, store } = await open([]);
  await act(async () => store.dispatch(setReaderEnglish('full')));
  expect(result.current.notesOf(1)).toBeUndefined();
  expect(result.current).toMatchObject({ text: undefined, count: { words: 2, known: 0 } });
  await act(async () => store.dispatch(setReaderEnglish('tap')));
  expect(result.current.notesOf(1)).toEqual([]);
});

test('the next account keeps the way of reading, not what the last one knew', async () => {
  const { store } = await open([]);
  store.dispatch(wordTold({ rootId: 2, known: true }));
  store.dispatch(accountSwitched());
  expect(store.getState().settings).toMatchObject({ readerEnglish: 'notes', toldRootIds: [] });
});
