import { fireEvent, render, screen } from '@testing-library/react-native';

import { OpeningSection } from '@/components/explore/OpeningSection';
import type { Article } from '@/types/articles.types';

import { articleId } from '../../helpers/ids';

const mockPush = jest.fn();
const mockPrefetch = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/hooks/articles/useArticlePrefetch', () => ({
  useArticlePrefetch: () => mockPrefetch,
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

test('the lead shows its topic in Arabic and opens its text from the start', async () => {
  await render(
    <OpeningSection articles={[article(1, 'Gratitude'), article(2, 'Trust'), article(3, 'Awe')]} />,
  );

  expect(screen.getByText('إِحْسَان')).toBeOnTheScreen();
  expect(screen.getByText('Trust')).toBeOnTheScreen();
  expect(screen.getByText('Awe')).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId('lead-article-1'));

  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(mockPush.mock.lastCall)).toContain('disableAutoScroll');
});

test('draws nothing without a text to open on', async () => {
  await render(<OpeningSection articles={[]} />);

  expect(screen.toJSON()).toBeNull();
});
