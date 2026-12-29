import type { PropsWithChildren } from 'react';
import { Provider } from 'react-redux';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { SentenceEnglish } from '@/components/article/SentenceEnglish';
import { setupTestStore } from '@/__tests__/helpers/testStore';
import type { SentenceWord } from '@/types/vocabulary.types';

const seed = { id: 7, word_form: 'نَواةٍ', english: 'a seed', root_id: 3 } as SentenceWord;
const onToggle = jest.fn();
const onNotePress = jest.fn();

const TestStoreProvider = ({ children }: PropsWithChildren) => (
  <Provider store={setupTestStore()}>{children}</Provider>
);

const show = (isShown: boolean, notes: SentenceWord[] = [seed]) =>
  render(
    <SentenceEnglish
      english="like a seed that you planted"
      isShown={isShown}
      notes={notes}
      number={4}
      onNotePress={onNotePress}
      onToggle={onToggle}
    />,
    { wrapper: TestStoreProvider },
  );

test('a note says its word and opens it', async () => {
  await show(false);
  await fireEvent.press(screen.getByLabelText('نَواةٍ: a seed'));
  expect(onNotePress).toHaveBeenCalledWith(seed);
});

test('the translation is away until asked for, also where nothing needs a note', async () => {
  await show(false, []);
  expect(screen.queryByText('like a seed that you planted')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Show English for sentence 4'));
  expect(onToggle).toHaveBeenCalledTimes(1);
});

test('the open translation can be put away again', async () => {
  await show(true);
  expect(screen.getByText('like a seed that you planted')).toBeTruthy();
  expect(screen.getByLabelText('Hide English for sentence 4')).toBeTruthy();
});
