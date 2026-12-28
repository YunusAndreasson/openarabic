/**
 * Hook Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - Note: No test.concurrent() - hook tests use renderHook
 * - Note: jest.mocked() used for type-safe mocking where needed
 */

import { renderHook } from '@testing-library/react-native';
import { describe, expect, it } from '@jest/globals';

import { useMountSafety } from '@/hooks/common/useMountSafety';

describe('useMountSafety', () => {
  test('should return a ref that is true when mounted', async () => {
    const { result } = await renderHook(() => useMountSafety());

    expect(result.current.current).toBeTruthy();
  });

  test('should set ref to false when component unmounts', async () => {
    const { result, unmount } = await renderHook(() => useMountSafety());

    expect(result.current.current).toBeTruthy();

    await unmount();

    expect(result.current.current).toBeFalsy();
  });

  test('should maintain same ref instance across re-renders', async () => {
    const { result, rerender } = await renderHook(() => useMountSafety());

    const firstRef = result.current;

    await rerender(undefined);

    expect(result.current).toBe(firstRef);
    expect(result.current.current).toBeTruthy();
  });

  test('should be true immediately after mount', async () => {
    const { result } = await renderHook(() => useMountSafety());

    // Should be true right away, not waiting for effect
    expect(result.current.current).toBeTruthy();
  });

  test('should prevent state updates after unmount (practical example)', async () => {
    const { result, unmount } = await renderHook(() => useMountSafety());

    const isMountedRef = result.current;
    let updateResult = '';

    // Simulate async operation
    setTimeout(() => {
      // Check before updating state
      if (isMountedRef.current) {
        updateResult = 'updated';
      } else {
        updateResult = 'skipped';
      }
    }, 100);

    // Unmount immediately (before timeout completes)
    await unmount();

    // Verify ref is now false
    expect(isMountedRef.current).toBeFalsy();
    expect(updateResult).toBe(''); // Not set yet because timeout hasn't run
  });

  test('should allow state updates when still mounted (practical example)', async () => {
    const { result } = await renderHook(() => useMountSafety());

    const isMountedRef = result.current;

    // Component is still mounted, ref should be true
    expect(isMountedRef.current).toBeTruthy();

    // Simulate checking before state update
    const shouldUpdate = isMountedRef.current;

    // Should allow update because component is still mounted
    expect(shouldUpdate).toBeTruthy();
  });

  test('should handle multiple mount/unmount cycles', async () => {
    const { result, unmount } = await renderHook(() => useMountSafety());

    expect(result.current.current).toBeTruthy();

    await unmount();
    expect(result.current.current).toBeFalsy();

    // A rendered tree cannot come back after unmount; a second cycle is a new mount.
    const second = await renderHook(() => useMountSafety());
    expect(second.result.current.current).toBeTruthy();
    await second.unmount();
    expect(second.result.current.current).toBeFalsy();
    expect(result.current.current).toBeFalsy();
  });
});
