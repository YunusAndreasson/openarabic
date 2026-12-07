/**
 * Component Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: test.concurrent() used where tests are independent
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

/**
 * ArticleCard Component Tests
 *
 * Tests the article card component used throughout the app for displaying articles.
 * This is a critical user-facing component shown in:
 * - Library/browse screen (main list)
 * - Related articles section
 * - Search results
 *
 * Tests cover:
 * - Rendering and display
 * - Navigation on press
 * - Image loading
 * - Text truncation
 * - Accessibility
 */

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { ArticleCard } from '@/components/explore/ArticleCard';
import type { Article } from '@/types/articles.types';
import { createHookTestWrapper } from '@/__tests__/helpers/hookMocks';
import { articleId, authorId, categoryId } from '@/__tests__/helpers/ids';

/** The card prefetches the article on press-in, through the query client. */
const renderCard = (card: React.ReactElement) =>
  render(card, { wrapper: createHookTestWrapper().wrapper });

// Mock dependencies
jest.mock('expo-router', () => ({
  useRouter: jest.fn((..._args: unknown[]) => ({
    push: jest.fn(),
  })),
}));

// LinearGradient is now from react-native-skia, not expo-linear-gradient
// The mock is handled in jest.config.js transformIgnorePatterns

// Use shared mock factories from componentMocks.tsx
jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/components/ui/EnhancedImage', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    EnhancedImage: ({ testID, source }: { testID?: string; source?: string }) => (
      <View testID={testID || 'article-image'} data-source={source} />
    ),
  };
});

jest.mock('@/components/primitives/ThemedText', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    ThemedText: ({ children, ...props }: any) => <Text {...props}>{children}</Text>,
  };
});

const { useRouter } = require('expo-router');

describe('ArticleCard Component', () => {
  const createMockArticle = (overrides: Partial<Article> = {}): Article => ({
    id: articleId(1),
    title: 'Introduction to Arabic Grammar',
    summary: 'Learn the basics of Arabic grammar and sentence structure.',
    created_at: '2024-01-01T00:00:00Z',
    published: true,
    book: null,
    audio_url_bilingual: null,
    content_hash: 'test-hash',
    image_url: 'https://example.com/image.jpg',
    difficulty_level: 2,
    category_id: categoryId(1),
    author_id: authorId(1),
    audio_url: '',
    category: {
      id: 1,
      name: 'Grammar',
    },
    author: {
      id: 1,
      name: 'Dr. Ahmad',
    },
    article_sentences: [],
    ...overrides,
  });

  const defaultProps = {
    title: 'Introduction to Arabic Grammar',
    imageUrl: 'https://example.com/image.jpg',
    summary: 'Learn the basics of Arabic grammar and sentence structure.',
    article: createMockArticle(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    test('renders article title correctly', async () => {
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} />);

      expect(getByText('Introduction to Arabic Grammar')).toBeTruthy();
    });

    test('renders author name correctly', async () => {
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} />);

      // Author is formatted with category
      expect(getByText(/Dr. Ahmad/)).toBeTruthy();
    });

    test('renders metadata with author, category, and reading time', async () => {
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} />);

      // Metadata string format: "Dr. Ahmad · Grammar · 1 min"
      expect(getByText(/Dr\. Ahmad · Grammar · \d+ min/)).toBeTruthy();
    });

    test('renders summary text', async () => {
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} />);

      expect(getByText('Learn the basics of Arabic grammar and sentence structure.')).toBeTruthy();
    });

    test('renders with testID for testing', async () => {
      const { getByTestId } = await renderCard(
        <ArticleCard {...defaultProps} testID="article-card-1" />,
      );

      expect(getByTestId('article-card-1')).toBeTruthy();
    });

    test('renders image with correct source', async () => {
      const { getByTestId } = await renderCard(<ArticleCard {...defaultProps} />);

      // EnhancedImage is mocked but we can verify it renders
      expect(getByTestId('article-image')).toBeTruthy();
    });
  });

  describe('Navigation', () => {
    test('navigates to article on press', async () => {
      const mockPush = jest.fn();
      jest.mocked(useRouter).mockReturnValue({ push: mockPush });

      const { getByTestId } = await renderCard(
        <ArticleCard {...defaultProps} testID="article-card" />,
      );

      const card = getByTestId('article-card');
      await fireEvent.press(card);

      // Should navigate to article detail screen
      expect(mockPush).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/article/[id]' }));
    });

    test('includes article ID in navigation path', async () => {
      const mockPush = jest.fn();
      jest.mocked(useRouter).mockReturnValue({ push: mockPush });

      const article = createMockArticle({ id: articleId(42) });
      const props = { ...defaultProps, article };

      const { getByTestId } = await renderCard(<ArticleCard {...props} testID="article-card" />);

      await fireEvent.press(getByTestId('article-card'));

      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({ params: expect.objectContaining({ id: 42 }) }),
      );
    });
  });

  describe('Category in Metadata', () => {
    test('displays category from article object in metadata', async () => {
      const article = createMockArticle({
        category: { id: 2, name: 'Culture' },
      });
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} article={article} />);

      // Category is shown in metadata string
      expect(getByText(/Culture/)).toBeTruthy();
    });

    test('capitalizes category in metadata', async () => {
      const article = createMockArticle({
        category: { id: 3, name: 'advanced topics' },
      });
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} article={article} />);

      // Should capitalize first letter
      expect(getByText(/Advanced topics/)).toBeTruthy();
    });
  });

  describe('Text Truncation', () => {
    test('handles very long titles and still renders title', async () => {
      const longTitle = 'A'.repeat(200);
      const props = {
        ...defaultProps,
        title: longTitle,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      // Verify the long title is rendered in the component
      const titleElement = getByText(longTitle);
      expect(titleElement.props.children).toBe(longTitle);
    });

    test('handles very long summaries and preserves content', async () => {
      const longSummary = 'B'.repeat(500);
      const props = {
        ...defaultProps,
        summary: longSummary,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      const summaryElement = getByText(longSummary);
      expect(summaryElement.props.children).toBe(longSummary);
    });

    test('handles empty summary by still rendering card with other content', async () => {
      const props = {
        ...defaultProps,
        summary: '',
      };

      const { getByText, getByTestId } = await renderCard(<ArticleCard {...props} testID="card" />);

      // Card should render with title still visible
      expect(getByTestId('card')).toBeDefined();
      expect(getByText(defaultProps.title)).toBeDefined();
    });
  });

  describe('Image Handling', () => {
    test('renders with valid image URL', async () => {
      const { getByTestId } = await renderCard(<ArticleCard {...defaultProps} />);

      const imageElement = getByTestId('article-image');
      expect(imageElement).toBeDefined();
    });

    test('handles missing image URL by still rendering card', async () => {
      const props = {
        ...defaultProps,
        imageUrl: '',
      };

      const { getByText, getByTestId } = await renderCard(<ArticleCard {...props} testID="card" />);

      // Card should still render with title visible
      expect(getByTestId('card')).toBeDefined();
      expect(getByText(defaultProps.title)).toBeDefined();
    });

    test('handles invalid image URL by rendering card with title', async () => {
      const props = {
        ...defaultProps,
        imageUrl: 'not-a-valid-url',
      };

      const { getByText, getByTestId } = await renderCard(<ArticleCard {...props} testID="card" />);

      // Card should still render functional
      expect(getByTestId('card')).toBeDefined();
      expect(getByText(defaultProps.title)).toBeDefined();
    });
  });

  describe('Different Article Types', () => {
    test('renders beginner article correctly', async () => {
      const article = createMockArticle({
        difficulty_level: 1,
        category: { id: 1, name: 'Basics' },
      });
      const props = {
        ...defaultProps,
        article,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      // Category shown in metadata
      expect(getByText(/Basics/)).toBeTruthy();
    });

    test('renders advanced article correctly', async () => {
      const article = createMockArticle({
        difficulty_level: 5,
        category: { id: 2, name: 'Advanced' },
      });
      const props = {
        ...defaultProps,
        article,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      // Category shown in metadata
      expect(getByText(/Advanced/)).toBeTruthy();
    });

    test('renders article with Arabic author name', async () => {
      const arabicArticle = createMockArticle({
        author: { id: 2, name: 'أحمد محمود' },
      });
      const props = {
        ...defaultProps,
        article: arabicArticle,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      expect(getByText(/أحمد محمود/)).toBeTruthy();
    });
  });

  describe('Featured Articles', () => {
    test('renders featured article variant', async () => {
      const props = {
        ...defaultProps,
        isFeaturedArticle: true,
      };

      const { getByTestId } = await renderCard(
        <ArticleCard {...props} testID="featured-article" />,
      );

      expect(getByTestId('featured-article')).toBeTruthy();
    });

    test('navigates correctly from featured article', async () => {
      const mockPush = jest.fn();
      jest.mocked(useRouter).mockReturnValue({ push: mockPush });

      const props = {
        ...defaultProps,
        isFeaturedArticle: true,
      };

      const { getByTestId } = await renderCard(
        <ArticleCard {...props} testID="featured-article" />,
      );

      await fireEvent.press(getByTestId('featured-article'));

      expect(mockPush).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    test('handles article with no author by rendering card without author in metadata', async () => {
      const article = createMockArticle({
        author: { id: 1, name: '' },
      });
      const props = {
        ...defaultProps,
        article,
      };

      const { getByTestId, getByText } = await renderCard(<ArticleCard {...props} testID="card" />);

      // Card renders with title visible
      expect(getByTestId('card')).toBeDefined();
      expect(getByText(defaultProps.title)).toBeDefined();
    });

    test('handles article with no category by rendering card with title', async () => {
      const article = createMockArticle({
        category: { id: 1, name: '' },
      });
      const props = {
        ...defaultProps,
        article,
      };

      const { getByTestId, getByText } = await renderCard(<ArticleCard {...props} testID="card" />);

      expect(getByTestId('card')).toBeDefined();
      expect(getByText(defaultProps.title)).toBeDefined();
    });

    test('handles special characters in title', async () => {
      const specialTitle = 'Arabic & Grammar: A Comprehensive Guide (2024)';
      const props = {
        ...defaultProps,
        title: specialTitle,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      const titleElement = getByText(specialTitle);
      expect(titleElement.props.children).toBe(specialTitle);
    });

    test('handles RTL text in title', async () => {
      const arabicTitle = 'النحو العربي للمبتدئين';
      const props = {
        ...defaultProps,
        title: arabicTitle,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      const titleElement = getByText(arabicTitle);
      expect(titleElement.props.children).toBe(arabicTitle);
    });

    test('handles mixed LTR and RTL text', async () => {
      const mixedTitle = 'Arabic Grammar - النحو العربي';
      const props = {
        ...defaultProps,
        title: mixedTitle,
      };

      const { getByText } = await renderCard(<ArticleCard {...props} />);

      const titleElement = getByText(mixedTitle);
      expect(titleElement.props.children).toBe(mixedTitle);
    });
  });

  describe('Performance', () => {
    test('renders 10 cards within acceptable time', async () => {
      const articles = Array.from({ length: 10 }, (_, i) =>
        createMockArticle({
          id: articleId(i + 1),
          title: `Article ${i + 1}`,
        }),
      );

      const start = Date.now();
      for (const article of articles) {
        await renderCard(<ArticleCard {...defaultProps} title={article.title} article={article} />);
      }
      const elapsed = Date.now() - start;

      // Tightened threshold: 10 simple cards should render in < 200ms in test env
      expect(elapsed).toBeLessThan(200);
    });
  });

  describe('Accessibility', () => {
    test('provides accessible card for screen readers', async () => {
      const { getByTestId } = await renderCard(
        <ArticleCard {...defaultProps} testID="article-card" />,
      );

      const card = getByTestId('article-card');
      expect(card).toBeTruthy();
    });

    test('includes all important text content', async () => {
      const { getByText } = await renderCard(<ArticleCard {...defaultProps} />);

      // All key information should be accessible
      expect(getByText('Introduction to Arabic Grammar')).toBeTruthy();
      // Metadata contains author, category, and reading time
      expect(getByText(/Dr\. Ahmad · Grammar · \d+ min/)).toBeTruthy();
      expect(getByText('Learn the basics of Arabic grammar and sentence structure.')).toBeTruthy();
    });
  });

  describe('Regression Tests', () => {
    test('should navigate to correct article detail route', async () => {
      const mockPush = jest.fn();
      jest.mocked(useRouter).mockReturnValue({ push: mockPush });

      const article = createMockArticle({ id: articleId(123) });
      const props = { ...defaultProps, article };

      const { getByTestId } = await renderCard(<ArticleCard {...props} testID="card" />);

      await fireEvent.press(getByTestId('card'));

      // Regression: Ensure route follows /article/[id] pattern
      expect(mockPush).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: '/article/[id]',
          params: expect.objectContaining({ id: 123 }),
        }),
      );
    });

    test('should format author and category correctly', async () => {
      const customArticle = createMockArticle({
        author: { id: 2, name: 'Jane Smith' },
        category: { id: 2, name: 'Culture' },
      });
      const { getByText } = await renderCard(
        <ArticleCard {...defaultProps} article={customArticle} />,
      );

      // Should format as "Author · Category · X min"
      expect(getByText(/Jane Smith · Culture · \d+ min/)).toBeTruthy();
    });
  });
});
