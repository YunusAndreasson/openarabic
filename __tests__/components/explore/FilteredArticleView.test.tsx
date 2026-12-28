/** The list of a topic: by reading progress, in the order it was opened with. */
import { render, screen } from '@testing-library/react-native';

import { FilteredArticleView } from '@/components/explore/FilteredArticleView';
import type { Article } from '@/types/articles.types';

import { articleId } from '../../helpers/ids';

let mockProgress = new Map<number, { last_sentence_read: number; total_sentences: number }>();
jest.mock('@/hooks/articles/useReadingProgress', () => ({
  useBulkReadingProgress: () => ({
    data: mockProgress,
    isLoading: false,
    isPlaceholderData: false,
  }),
}));
jest.mock('@shopify/flash-list', () => {
  const { Fragment } = jest.requireActual<typeof import('react')>('react');
  type MockListProps = {
    data: { id: string }[];
    renderItem: (row: { item: { id: string }; index: number }) => React.ReactNode;
  };
  return {
    FlashList: ({ data, renderItem }: MockListProps) =>
      data.map((item, index) => <Fragment key={item.id}>{renderItem({ item, index })}</Fragment>),
  };
});
jest.mock('@/components/explore/ArticleRow', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useArticleListContentStyle: () => ({}),
    ArticleRow: (row: { article: { title: string }; progressPercentage?: number }) => (
      <Text>{`${row.article.title} ${row.progressPercentage}`}</Text>
    ),
  };
});

const texts = ['Trust', 'Awe', 'Patience'].map(
  (title, index) => ({ id: articleId(index + 1), title, image_url: `${index}` }) as Article,
);
const read = (id: number, sentences: number) => {
  mockProgress = new Map(mockProgress).set(id, {
    last_sentence_read: sentences - 1,
    total_sentences: 10,
  });
};
const lines = () => screen.getAllByText(/./).map(line => line.props.children as string);

test('a text that is read keeps its place until the list is opened again', async () => {
  read(3, 10);
  const { rerender, unmount } = await render(<FilteredArticleView articles={texts} />);
  const opened = ['Unread', 'Trust 0', 'Awe 0', 'Completed', 'Patience undefined'];
  expect(lines()).toEqual(opened);

  read(2, 5);
  await rerender(<FilteredArticleView articles={texts} />);
  expect(lines()).toEqual(opened.with(2, 'Awe 50'));

  await unmount();
  await render(<FilteredArticleView articles={texts} />);
  expect(lines().slice(0, 4)).toEqual(['Continue reading', 'Awe 50', 'Unread', 'Trust 0']);
});
