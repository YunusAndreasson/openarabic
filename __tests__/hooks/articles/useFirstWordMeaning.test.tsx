/**
 * A new reader's first word opens its own meaning, once, when it is in view.
 */

import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ArticleWordTargets } from '@/hooks/articles/articleWordTargets';
import { useFirstWordMeaning } from '@/hooks/articles/useFirstWordMeaning';
import type { SentenceWord } from '@/types/vocabulary.types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const WORD = { id: 5 } as SentenceWord;
const SETTLED_MS = 5000;
let mockY = 400;

type Targets = NonNullable<React.ContextType<typeof ArticleWordTargets>>;
const targets = new Map([
  [
    WORD.id,
    {
      measureInWindow: (report: (x: number, y: number, w: number, h: number) => void) =>
        report(20, mockY, 60, 30),
    },
  ],
]) as unknown as Targets;

const wrapper = ({ children }: { children: ReactNode }) => (
  <ArticleWordTargets value={targets}>{children}</ArticleWordTargets>
);

describe('useFirstWordMeaning', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockY = 400;
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const settle = () => act(() => jest.advanceTimersByTime(SETTLED_MS));

  test('opens once, where the word stands', async () => {
    const onShow = jest.fn();
    const { result } = await renderHook(() => useFirstWordMeaning({ word: WORD, onShow }), {
      wrapper,
    });

    await act(() => result.current());
    expect(onShow).not.toHaveBeenCalled();
    await settle();
    await act(() => result.current());
    await settle();

    expect(onShow).toHaveBeenCalledTimes(1);
    expect(onShow).toHaveBeenCalledWith(WORD, { x: 20, y: 400, width: 60, height: 30 });
  });

  test('waits for a word below the screen to be scrolled to', async () => {
    const onShow = jest.fn();
    mockY = 5000;
    const { result } = await renderHook(() => useFirstWordMeaning({ word: WORD, onShow }), {
      wrapper,
    });

    await act(() => result.current());
    await settle();
    expect(onShow).not.toHaveBeenCalled();

    mockY = 400;
    await act(() => result.current());
    await settle();
    expect(onShow).toHaveBeenCalledTimes(1);
  });

  test('is called off by a word tapped first', async () => {
    const onShow = jest.fn();
    const { result, rerender } = await renderHook(
      ({ word }: { word: SentenceWord | undefined }) => useFirstWordMeaning({ word, onShow }),
      { wrapper, initialProps: { word: WORD as SentenceWord | undefined } },
    );

    await act(() => result.current());
    await rerender({ word: undefined });
    await settle();

    expect(onShow).not.toHaveBeenCalled();
  });
});
