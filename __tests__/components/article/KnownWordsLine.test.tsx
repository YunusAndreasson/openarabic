import { fireEvent, render, screen } from '@testing-library/react-native';

import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { KnownWordsLine } from '@/components/article/KnownWordsLine';
import { useAppSelector } from '@/store/hooks';
import { selectReaderEnglish } from '@/store/settingsSlice';

function Line({ known }: { known: number }) {
  return <KnownWordsLine mode={useAppSelector(selectReaderEnglish)} count={{ words: 40, known }} />;
}

const renderLine = (known: number) =>
  render(<Line known={known} />, { wrapper: createHookTestWrapper({ withRedux: true }).wrapper });

test('taking the offer says where the English went', async () => {
  await renderLine(12);
  expect(screen.queryByText('The arrow under a sentence shows its English.')).toBeNull();
  await fireEvent.press(screen.getByText('Read with word notes'));
  expect(screen.queryByText('Read with word notes')).toBeNull();
  expect(screen.getByText('The arrow under a sentence shows its English.')).toBeTruthy();
});

test('nothing is offered to a reader who knows few of the words', async () => {
  await renderLine(5);
  expect(screen.queryByText('Read with word notes')).toBeNull();
});
