import type { JSX } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { FirstWords } from '@/components/article/FirstWords';
import type { SentenceWord } from '@/types/vocabulary.types';

const words = ['one', 'two', 'three', 'four', 'five', 'six'].map(
  (english, index) =>
    ({ id: index + 1, root_id: index + 1, word_form: 'كلمة', english, root: null }) as SentenceWord,
);
const renderWithProviders = (element: JSX.Element) =>
  render(element, { wrapper: createHookTestWrapper({ withRedux: true }).wrapper });
const NONE: ReadonlySet<number> = new Set();

test('saves the five most used, one after the other', async () => {
  const save = jest.fn().mockResolvedValue(true);
  await renderWithProviders(<FirstWords recurring={words} savedRootIds={NONE} onSaveWord={save} />);
  await fireEvent.press(screen.getByText('Words to learn first'));
  expect(screen.queryByText('six')).toBeNull();
  await act(async () => fireEvent.press(screen.getByText('Add them to practice')));
  expect(save.mock.calls.map(([word]) => word.english)).toEqual([
    'one',
    'two',
    'three',
    'four',
    'five',
  ]);
});

test('stops at the first word the day has no room for', async () => {
  const save = jest.fn().mockResolvedValueOnce(true).mockResolvedValue(false);
  await renderWithProviders(<FirstWords recurring={words} savedRootIds={NONE} onSaveWord={save} />);
  await fireEvent.press(screen.getByText('Words to learn first'));
  await act(async () => fireEvent.press(screen.getByText('Add them to practice')));
  expect(save).toHaveBeenCalledTimes(2);
});

test('says which of them were saved when the limit came between', async () => {
  const list = (saved: ReadonlySet<number>) => (
    <FirstWords recurring={words} savedRootIds={saved} onSaveWord={jest.fn()} />
  );
  const { rerender } = await renderWithProviders(list(NONE));
  await fireEvent.press(screen.getByText('Words to learn first'));
  expect(screen.queryByLabelText('In practice')).toBeNull();
  await rerender(list(new Set([1, 2])));
  expect(screen.getAllByLabelText('In practice')).toHaveLength(2);
  expect(screen.getByText('Add them to practice')).toBeTruthy();
});

test('is not there when nearly all of them are in practice already', async () => {
  await renderWithProviders(
    <FirstWords recurring={words} savedRootIds={new Set([1, 2, 3, 4])} onSaveWord={jest.fn()} />,
  );
  expect(screen.queryByText('Words to learn first')).toBeNull();
});

test('a word told as known leaves the list, and one just saved stays', async () => {
  const list = (recurring: SentenceWord[], saved: ReadonlySet<number>) => (
    <FirstWords recurring={recurring} savedRootIds={saved} onSaveWord={jest.fn()} />
  );
  const { rerender } = await renderWithProviders(list(words.slice(0, 5), NONE));
  await fireEvent.press(screen.getByText('Words to learn first'));
  await rerender(list(words.slice(1, 5), new Set([3])));
  expect(screen.queryByText('one')).toBeNull();
  expect(screen.getByText('three')).toBeTruthy();
});
