/**
 * The app-wide player floats above the tab bar, so it shows over the tabs only.
 * On Android it draws over whatever else is up: it covered the sleep timer's
 * button, and hung in mid-air over a review.
 */

import { render } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { GlobalMiniPlayer } from '@/components/audio/GlobalMiniPlayer';

let mockSegments: string[] = [];
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  usePathname: () => `/${mockSegments.join('/')}`,
  useSegments: () => mockSegments,
}));

jest.mock('@/hooks/audio/useShouldShowMiniPlayer', () => ({ useShouldShowMiniPlayer: () => true }));
jest.mock('@/hooks/audio/useGlobalAudioState', () => ({
  useAudioProgress: () => ({ position: 0, duration: 60 }),
  useGlobalAudioState: () => ({ currentArticle: { id: 5, title: 'Patience' }, playing: true }),
}));
jest.mock('@/components/audio/MiniPlayer', () => ({
  MiniPlayer: ({ article }: { article: { title: string } }) => {
    const { Text } = require('react-native');
    return <Text>{article.title}</Text>;
  },
}));

describe('GlobalMiniPlayer', () => {
  beforeEach(() => {
    mockSegments = ['(tabs)', 'explore'];
  });

  test.each([[['(tabs)', 'explore']], [['(tabs)', 'practice', 'dictionary']]])(
    'shows over the tabs: %j',
    async segments => {
      mockSegments = segments;
      const { queryByText } = await render(<GlobalMiniPlayer />);
      expect(queryByText('Patience')).toBeTruthy();
    },
  );

  test.each([[['review']], [['sleep-timer']], [['article', '[id]']], [['auth']]])(
    'stands down outside them: %j',
    async segments => {
      mockSegments = segments;
      const { queryByText } = await render(<GlobalMiniPlayer />);
      expect(queryByText('Patience')).toBeNull();
    },
  );

  test("the reader's own player shows there", async () => {
    mockSegments = ['article', '[id]'];
    const { queryByText } = await render(<GlobalMiniPlayer placement="screen" />);
    expect(queryByText('Patience')).toBeTruthy();
  });
});
