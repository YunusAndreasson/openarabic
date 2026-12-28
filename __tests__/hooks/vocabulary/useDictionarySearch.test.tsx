import { act, renderHook } from '@testing-library/react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { useDictionarySearch } from '@/hooks/vocabulary/useDictionarySearch';

describe('useDictionarySearch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const type = async (hook: { current: ReturnType<typeof useDictionarySearch> }, value: string) =>
    act(async () => hook.current.setInput(value));
  const settle = async () => act(async () => jest.advanceTimersByTime(250));

  test('keeps the last term while the next one is being typed', async () => {
    const { result } = await renderHook(() => useDictionarySearch('book'));
    expect(result.current.term).toBe('book');

    await type(result, 'books');
    expect(result.current).toMatchObject({ term: 'book', isDebouncing: true });

    await settle();
    expect(result.current).toMatchObject({ term: 'books', isDebouncing: false });
  });

  test('a cleared field ends the search, so its results never answer the next one', async () => {
    const { result } = await renderHook(() => useDictionarySearch('book'));

    await type(result, '');
    expect(result.current).toMatchObject({ term: '', isDebouncing: false });

    await type(result, 'pen');
    expect(result.current).toMatchObject({ term: '', isDebouncing: true });

    await settle();
    expect(result.current.term).toBe('pen');
  });
});
