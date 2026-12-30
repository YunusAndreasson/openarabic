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

test('taking the offer puts it away', async () => {
  await renderLine(12);
  await fireEvent.press(screen.getByText('English for new words only'));
  expect(screen.queryByText('English for new words only')).toBeNull();
  expect(screen.getByText('12 of 40 words known')).toBeTruthy();
});

test('nothing is offered to a reader who knows few of the words', async () => {
  await renderLine(5);
  expect(screen.queryByText('English for new words only')).toBeNull();
});
