import { fireEvent, render, screen } from '@testing-library/react-native';

import { OpeningSection } from '@/components/explore/OpeningSection';
import type { Article } from '@/types/articles.types';

import { articleId } from '../../helpers/ids';

const mockPush = jest.fn();
const mockPrefetch = jest.fn();
const mockReady = jest.fn();
const mockIsFocused = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useNavigation: () => ({ isFocused: mockIsFocused }),
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/hooks/articles/useArticlePrefetch', () => ({
  useArticlePrefetch: () => mockPrefetch,
  useArticleReady: (id: number) => mockReady(id),
}));

const article = (id: number, title: string) =>
  ({
    id: articleId(id),
    title,
    image_url: `https://host/images/${id}.webp`,
    article_sentences: [],
    author: { name: 'Ibn al-Qayyim' },
    category: { name: 'ihsan' },
  }) as unknown as Article;

let now = Date.now();
beforeEach(() => {
  // Each test long after the last, whose tap would still hold the page's lock.
  now += 60_000;
  jest.useFakeTimers({ now, doNotFake: ['queueMicrotask', 'setImmediate'] });
  mockIsFocused.mockReturnValue(true);
  mockPush.mockClear();
  mockReady.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
});

test('the leads show their topic in Arabic and open their text from the start', async () => {
  await render(
    <OpeningSection
      leads={[article(1, 'Gratitude'), article(4, 'Patience')]}
      pair={[article(2, 'Trust'), article(3, 'Awe')]}
    />,
  );

  expect(screen.getAllByText('إِحْسَان')).toHaveLength(2);
  expect(screen.getByText('Patience')).toBeOnTheScreen();
  expect(screen.getByText('Trust')).toBeOnTheScreen();
  expect(screen.getByText('Awe')).toBeOnTheScreen();

  // Only the first is fetched before anyone asks for it.
  expect(mockReady.mock.calls).toEqual([[1]]);

  await fireEvent.press(screen.getByTestId('lead-article-1'));

  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(mockPush.mock.lastCall)).toContain('disableAutoScroll');
});

test('a second cover tapped while a text is opening does not open another', async () => {
  await render(<OpeningSection leads={[article(1, 'Gratitude')]} pair={[article(2, 'Trust')]} />);

  // The router has not acted on the first tap yet, and then it has.
  await fireEvent.press(screen.getByTestId('lead-article-1'));
  await fireEvent.press(screen.getByText('Trust'));
  jest.setSystemTime(now + 5000);
  mockIsFocused.mockReturnValue(false);
  await fireEvent.press(screen.getByText('Trust'));

  expect(mockPush).toHaveBeenCalledTimes(1);
});

test('draws nothing without a text to open on', async () => {
  await render(<OpeningSection leads={[]} pair={[]} />);

  expect(screen.toJSON()).toBeNull();
});
