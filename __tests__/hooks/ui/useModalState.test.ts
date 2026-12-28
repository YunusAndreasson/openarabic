/**
 * Hook Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - hook tests use renderHook
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

import { act, renderHook } from '@testing-library/react-native';
import { describe, expect, it } from '@jest/globals';

import { useModalState } from '@/hooks/ui/useModalState';

interface TestData {
  id: number;
  name: string;
}

describe('useModalState', () => {
  test('should initialize with modal closed and no data', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    expect(result.current.isVisible).toBeFalsy();
    expect(result.current.data).toBeNull();
  });

  test('should open modal without data', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    await act(() => {
      result.current.open();
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toBeNull();
  });

  test('should open modal with data payload', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const testData: TestData = { id: 1, name: 'Test' };

    await act(() => {
      result.current.open(testData);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toEqual(testData);
  });

  test('should close modal and clear data', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const testData: TestData = { id: 1, name: 'Test' };

    await act(() => {
      result.current.open(testData);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toEqual(testData);

    await act(() => {
      result.current.close();
    });

    expect(result.current.isVisible).toBeFalsy();
    expect(result.current.data).toBeNull();
  });

  test.each([
    {
      description: 'closed to open',
      setup: () => {},
      expectedBefore: false,
      expectedAfter: true,
    },
    {
      description: 'open to closed',
      setup: async (result: any) => {
        await act(() => {
          result.current.open();
        });
      },
      expectedBefore: true,
      expectedAfter: false,
    },
  ])('should toggle modal from $description', async ({ setup, expectedBefore, expectedAfter }) => {
    const { result } = await renderHook(() => useModalState<TestData>());

    await setup(result);

    expect(result.current.isVisible).toBe(expectedBefore);

    await act(() => {
      result.current.toggle();
    });

    expect(result.current.isVisible).toBe(expectedAfter);
    if (!expectedAfter) {
      expect(result.current.data).toBeNull();
    }
  });

  test('should toggle with data payload when opening', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const testData: TestData = { id: 2, name: 'Toggle Test' };

    await act(() => {
      result.current.toggle(testData);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toEqual(testData);
  });

  test('should update data when opening modal multiple times', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const data1: TestData = { id: 1, name: 'First' };
    const data2: TestData = { id: 2, name: 'Second' };

    await act(() => {
      result.current.open(data1);
    });

    expect(result.current.data).toEqual(data1);

    await act(() => {
      result.current.close();
    });

    await act(() => {
      result.current.open(data2);
    });

    expect(result.current.data).toEqual(data2);
  });

  test('should maintain stable function references', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const { open, close, toggle } = result.current;

    // Open and close to trigger state changes
    await act(() => {
      open();
    });
    await act(() => {
      close();
    });

    // Function references should remain stable
    expect(result.current.open).toBe(open);
    expect(result.current.close).toBe(close);
    expect(result.current.toggle).toBe(toggle);
  });

  test.each([
    {
      type: 'string',
      value: 'test string',
    },
    {
      type: 'number',
      value: 42,
    },
    {
      type: 'object',
      value: { id: 1, name: 'Test' },
    },
  ])('should work with $type data type', async ({ value }) => {
    const { result } = await renderHook(() => useModalState<typeof value>());

    await act(() => {
      result.current.open(value);
    });

    expect(result.current.data).toEqual(value);
  });

  test('should handle undefined payload gracefully', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    await act(() => {
      result.current.open(undefined);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toBeNull();
  });

  test('should allow opening modal without closing first', async () => {
    const { result } = await renderHook(() => useModalState<TestData>());

    const data1: TestData = { id: 1, name: 'First' };
    const data2: TestData = { id: 2, name: 'Second' };

    await act(() => {
      result.current.open(data1);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toEqual(data1);

    // Open again without closing - should update data
    await act(() => {
      result.current.open(data2);
    });

    expect(result.current.isVisible).toBeTruthy();
    expect(result.current.data).toEqual(data2);
  });

  test('should handle complex object data', async () => {
    interface ComplexData {
      user: { id: number; name: string };
      metadata: { timestamp: string; tags: string[] };
    }

    const { result } = await renderHook(() => useModalState<ComplexData>());

    const complexData: ComplexData = {
      user: { id: 1, name: 'John' },
      metadata: {
        timestamp: '2024-01-01',
        tags: ['tag1', 'tag2'],
      },
    };

    await act(() => {
      result.current.open(complexData);
    });

    expect(result.current.data).toEqual(complexData);
  });
});
