/**
 * MiniPlayer Component Tests
 *
 * Tests mini audio player with progress, controls, and display.
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 */

import { render, fireEvent } from '@testing-library/react-native';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import React from 'react';

import { MiniPlayer } from '@/components/audio/MiniPlayer';
import { STRINGS } from '@/constants/strings';

// Use shared mock factories
jest.mock('react-native-reanimated', () =>
  require('@/__tests__/helpers/componentMocks').createReanimatedMock(),
);

jest.mock('@/hooks/theme/useColors', () =>
  require('@/__tests__/helpers/componentMocks').useColorsMockFactory(),
);

jest.mock('@/hooks/animations', () =>
  require('@/__tests__/helpers/componentMocks').createAnimationHooksMock(),
);

jest.mock('@/utils/haptics', () => ({
  lightFeedback: jest.fn(),
  mediumFeedback: jest.fn(),
  successFeedback: jest.fn(),
  selectionFeedback: jest.fn(),
  errorFeedback: jest.fn(),
}));

// Mock EnhancedImage
jest.mock('@/components/ui/EnhancedImage', () => ({
  EnhancedImage: ({ style }: { style: object }) => {
    const { View } = require('react-native');
    return <View testID="enhanced-image" style={style} />;
  },
}));

// Mock ProgressBar. BaseCard stays real — it owns the miniplayer's surface, and
// the "solid elevated surface" assertions below are about exactly that.
jest.mock('@/components/common', () => ({
  BaseCard: require('@/components/common/BaseCard').BaseCard,
  ProgressBar: ({ progress }: { progress: number }) => {
    const { View } = require('react-native');
    return <View testID="progress-bar" accessibilityValue={{ now: progress }} />;
  },
}));

describe('MiniPlayer', () => {
  const mockArticle = {
    id: 1,
    title: 'Test Article Title',
    author: 'Test Author',
    category: 'Test Category',
    image_url: 'https://example.com/image.jpg',
  };

  const mockOnTogglePause = jest.fn();
  const mockOnStop = jest.fn();
  const mockOnOptionsPress = jest.fn();
  const mockOnOpenArticle = jest.fn();

  const defaultProps = {
    article: mockArticle,
    isTimerActive: false,
    position: 30,
    duration: 180,
    isPlaying: true,
    onTogglePause: mockOnTogglePause,
    onStop: mockOnStop,
    onOptionsPress: mockOnOptionsPress,
    onOpenArticle: mockOnOpenArticle,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test('uses a solid elevated surface at the app root', async () => {
      const { getByTestId } = await render(<MiniPlayer {...defaultProps} />);
      const surface = getByTestId('mini-player-surface');

      expect(surface).toHaveStyle({ backgroundColor: '#EEEEEE' });
      expect(surface.props.glassEffectStyle).toBeUndefined();
    });

    test('uses the same solid elevated surface inside a screen modal', async () => {
      const { getByTestId } = await render(<MiniPlayer {...defaultProps} placement="screen" />);
      const surface = getByTestId('mini-player-surface');

      expect(surface.props.glassEffectStyle).toBeUndefined();
      expect(surface).toHaveStyle({ backgroundColor: '#EEEEEE' });
    });

    test('renders article title', async () => {
      const { getByText } = await render(<MiniPlayer {...defaultProps} />);
      expect(getByText('Test Article Title')).toBeTruthy();
    });

    test('renders formatted author and category', async () => {
      const { getByText } = await render(<MiniPlayer {...defaultProps} />);
      // formatArticleMetadata combines author and category
      expect(getByText(/Test Author/)).toBeTruthy();
    });

    test('renders time display', async () => {
      const { getByText } = await render(<MiniPlayer {...defaultProps} />);
      // Position 30s, Duration 180s = "0:30 / 3:00"
      expect(getByText('0:30 / 3:00')).toBeTruthy();
    });

    test('shows no clock while the track is still loading', async () => {
      const { queryByText } = await render(
        <MiniPlayer {...defaultProps} position={0} duration={0} />,
      );
      expect(queryByText('0:00 / 0:00')).toBeNull();
    });

    test('renders artwork image', async () => {
      const { getByTestId } = await render(<MiniPlayer {...defaultProps} />);
      expect(getByTestId('enhanced-image')).toBeTruthy();
    });

    test('renders progress bar', async () => {
      const { getByTestId } = await render(<MiniPlayer {...defaultProps} />);
      expect(getByTestId('progress-bar')).toBeTruthy();
    });
  });

  describe('Queue Position', () => {
    test('does not render queue position when not provided', async () => {
      const { queryByText } = await render(<MiniPlayer {...defaultProps} />);
      expect(queryByText(/of/)).toBeNull();
    });

    test('renders queue position when total > 1', async () => {
      const { getByText } = await render(
        <MiniPlayer {...defaultProps} queuePosition={{ current: 2, total: 5 }} />,
      );
      expect(getByText('2/5')).toBeTruthy();
    });

    test('does not render queue position when total is 1', async () => {
      const { queryByText } = await render(
        <MiniPlayer {...defaultProps} queuePosition={{ current: 1, total: 1 }} />,
      );
      expect(queryByText('1/1')).toBeNull();
    });
  });

  describe('Timer State', () => {
    test.each([
      [false, STRINGS.PLAYBACK_OPTIONS_A11Y],
      [true, STRINGS.PLAYBACK_OPTIONS_TIMER_ON_A11Y],
    ])('the options button opens the options (timer running: %s)', async (isTimerActive, name) => {
      const { getByLabelText } = await render(
        <MiniPlayer {...defaultProps} isTimerActive={isTimerActive} />,
      );

      await fireEvent.press(getByLabelText(name));

      expect(mockOnOptionsPress).toHaveBeenCalledTimes(1);
    });

    test('timer button reflects active state visually', async () => {
      const { rerender, toJSON } = await render(
        <MiniPlayer {...defaultProps} isTimerActive={false} />,
      );
      const inactiveSnapshot = JSON.stringify(toJSON());

      await rerender(<MiniPlayer {...defaultProps} isTimerActive={true} />);
      const activeSnapshot = JSON.stringify(toJSON());

      // Visual representation should differ based on timer state
      expect(inactiveSnapshot).not.toBe(activeSnapshot);
    });

    test('a running timer is painted in the tint, never the warning colour', async () => {
      const { toJSON } = await render(<MiniPlayer {...defaultProps} isTimerActive={true} />);
      const snapshot = JSON.stringify(toJSON());

      expect(snapshot).toContain('#4a7c59'); // mock tint
      expect(snapshot).not.toContain('#FF9800'); // mock warning
    });
  });

  describe('Playback controls', () => {
    test('while playing, the primary control pauses and the options sit beside it', async () => {
      const { getByLabelText, queryByLabelText } = await render(<MiniPlayer {...defaultProps} />);

      await fireEvent.press(getByLabelText('Pause'));
      expect(mockOnTogglePause).toHaveBeenCalledTimes(1);
      expect(getByLabelText(STRINGS.PLAYBACK_OPTIONS_A11Y)).toBeTruthy();
      expect(queryByLabelText('Stop listening')).toBeNull();
    });

    test('while paused, the primary control resumes and Stop joins the options', async () => {
      const { getByLabelText } = await render(<MiniPlayer {...defaultProps} isPlaying={false} />);

      await fireEvent.press(getByLabelText('Resume'));
      expect(mockOnTogglePause).toHaveBeenCalledTimes(1);

      await fireEvent.press(getByLabelText('Stop listening'));
      expect(mockOnStop).toHaveBeenCalledTimes(1);
      expect(getByLabelText(STRINGS.PLAYBACK_OPTIONS_A11Y)).toBeTruthy();
    });
  });

  describe('Opening the article', () => {
    test('the artwork and title open the playing article', async () => {
      const { getByTestId } = await render(<MiniPlayer {...defaultProps} />);

      await fireEvent.press(getByTestId('mini-player-open-article'));
      expect(mockOnOpenArticle).toHaveBeenCalledTimes(1);
    });

    test('on its own reader the body is not a button', async () => {
      const { queryByTestId, getByText } = await render(
        <MiniPlayer {...defaultProps} onOpenArticle={undefined} />,
      );

      expect(queryByTestId('mini-player-open-article')).toBeNull();
      expect(getByText('Test Article Title')).toBeTruthy();
    });
  });

  describe('Time Formatting', () => {
    test('formats time correctly for short durations', async () => {
      const { getByText } = await render(
        <MiniPlayer {...defaultProps} position={5} duration={60} />,
      );
      expect(getByText('0:05 / 1:00')).toBeTruthy();
    });

    test('formats time correctly for long durations', async () => {
      const { getByText } = await render(
        <MiniPlayer {...defaultProps} position={3661} duration={7200} />,
      );
      // 3661s = 61:01, 7200s = 120:00 (M:SS format, not H:MM:SS)
      expect(getByText('61:01 / 120:00')).toBeTruthy();
    });

    test('handles zero position', async () => {
      const { getByText } = await render(
        <MiniPlayer {...defaultProps} position={0} duration={180} />,
      );
      expect(getByText('0:00 / 3:00')).toBeTruthy();
    });
  });

  describe('Memoization', () => {
    test('renders consistently with same props', async () => {
      const { toJSON, rerender } = await render(<MiniPlayer {...defaultProps} />);
      const firstRender = JSON.stringify(toJSON());

      await rerender(<MiniPlayer {...defaultProps} />);
      const secondRender = JSON.stringify(toJSON());

      expect(firstRender).toBe(secondRender);
    });

    test('updates when article changes', async () => {
      const { rerender, getByText } = await render(<MiniPlayer {...defaultProps} />);
      expect(getByText('Test Article Title')).toBeTruthy();

      await rerender(
        <MiniPlayer {...defaultProps} article={{ ...mockArticle, id: 2, title: 'New Article' }} />,
      );
      expect(getByText('New Article')).toBeTruthy();
    });
  });
});
